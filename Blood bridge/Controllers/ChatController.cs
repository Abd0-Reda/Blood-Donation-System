using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Json;
using BloodBridge.Data;
using BloodBridge.Infrastructure;
using BloodBridge.Models;
using BloodBridge.Services;
using BloodBridge.ViewModels;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BloodBridge.Controllers;

[Authorize]
[Route("Chat")]
public class ChatController : Controller
{
    private readonly AppDbContext _db;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<ChatController> _logger;

    public ChatController(AppDbContext db, IHttpClientFactory httpClientFactory,
        IConfiguration configuration, ILogger<ChatController> logger)
    {
        _db = db;
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
        _logger = logger;
    }

    [HttpGet("")]
    public IActionResult Index()
    {
        if (!CanUseAssistant()) return Forbid();

        var role = GetRoleKey();
        return View(new ChatPageViewModel
        {
            UserName = User.GetFullName(),
            RoleName = Roles.Label(role),
            RoleKey = role,
            IsArabic = Language.IsArabic
        });
    }

    [HttpGet("conversations")]
    public async Task<IActionResult> Conversations()
    {
        if (!CanUseAssistant()) return Forbid();
        var userId = User.GetUserId();
        var items = await _db.ChatConversations.AsNoTracking()
            .Where(c => c.UserId == userId)
            .OrderByDescending(c => c.UpdatedAt)
            .Take(60)
            .Select(c => new { c.Id, c.Title, c.CreatedAt, c.UpdatedAt })
            .ToListAsync();
        return Json(items);
    }

    [HttpPost("new")]
    public async Task<IActionResult> NewConversation()
    {
        if (!CanUseAssistant()) return Forbid();
        var conversation = new ChatConversation
        {
            UserId = User.GetUserId(),
            Title = "New conversation",
            RoleName = GetRoleKey(),
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        _db.ChatConversations.Add(conversation);
        await _db.SaveChangesAsync();
        return Json(new { id = conversation.Id, title = conversation.Title });
    }

    [HttpGet("history/{id:int}")]
    public async Task<IActionResult> History(int id)
    {
        if (!CanUseAssistant()) return Forbid();
        var userId = User.GetUserId();
        var conversation = await _db.ChatConversations.AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == id && c.UserId == userId);
        if (conversation == null) return NotFound();

        var messages = await _db.ChatMessages.AsNoTracking()
            .Where(m => m.ConversationId == id)
            .OrderByDescending(m => m.Id)
            .Take(100)
            .OrderBy(m => m.Id)
            .Select(m => new { m.Id, m.Role, m.Content, m.CreatedAt })
            .ToListAsync();
        return Json(new { conversation.Id, conversation.Title, messages });
    }

    [HttpPost("send")]
    [RequestSizeLimit(64_000)]
    public async Task<IActionResult> Send([FromBody] ChatSendRequest request)
    {
        if (!CanUseAssistant()) return Forbid();

        var message = (request.Message ?? "").Trim();
        if (message.Length == 0) return BadRequest(new { success = false, message = "Please enter a message." });
        if (message.Length > 6000) return BadRequest(new { success = false, message = "Message is too long (maximum 6000 characters)." });

        var userId = User.GetUserId();
        ChatConversation? conversation = null;
        if (request.ConversationId.HasValue)
        {
            conversation = await _db.ChatConversations
                .FirstOrDefaultAsync(c => c.Id == request.ConversationId.Value && c.UserId == userId);
            if (conversation == null) return NotFound(new { success = false, message = "Conversation not found." });
        }
        else
        {
            conversation = new ChatConversation
            {
                UserId = userId,
                Title = "New conversation",
                RoleName = GetRoleKey(),
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            _db.ChatConversations.Add(conversation);
            await _db.SaveChangesAsync();
        }

        var webhookUrl = _configuration["AiAssistant:WebhookUrl"];
        if (string.IsNullOrWhiteSpace(webhookUrl))
            return StatusCode(503, new { success = false, message = "The AI assistant is not connected yet. Configure AiAssistant:WebhookUrl in your local settings." });

        var priorMessages = await _db.ChatMessages.AsNoTracking()
            .Where(m => m.ConversationId == conversation.Id)
            .OrderByDescending(m => m.Id)
            .Take(12)
            .OrderBy(m => m.Id)
            .Select(m => new { role = m.Role, content = m.Content })
            .ToListAsync();

        //var roleKey = GetRoleKey();
        //var payload = new
        //{
        //    message,
        //    conversationId = conversation.Id,
        //    userId,
        //    userName = User.GetFullName(),
        //    role = roleKey,
        //    roleLabel = Roles.Label(roleKey),
        //    hospitalId = User.GetHospitalId(),
        //    language = Language.Current,
        //    history = priorMessages
        //};

        var roleKey = GetRoleKey();

        // Get nearby hospitals from SQL Server for the authenticated donor
        var nearbyHospitals = await GetNearbyHospitalsAsync(userId, roleKey);

        var payload = new
        {
            message,
            conversationId = conversation.Id,
            userId,
            userName = User.GetFullName(),
            role = roleKey,
            roleLabel = Roles.Label(roleKey),
            hospitalId = User.GetHospitalId(),
            language = Language.Current,
            history = priorMessages,

            // Real hospital data from SQL Server
            nearbyHospitals
        };

        string answer;
        try
        {
            var client = _httpClientFactory.CreateClient("BloodBridgeAI");
            using var httpRequest = new HttpRequestMessage(HttpMethod.Post, webhookUrl)
            {
                Content = JsonContent.Create(payload)
            };
            var secret = _configuration["AiAssistant:WebhookSecret"];
            if (!string.IsNullOrWhiteSpace(secret))
                httpRequest.Headers.TryAddWithoutValidation("X-BloodBridge-Secret", secret);

            using var response = await client.SendAsync(httpRequest, HttpCompletionOption.ResponseHeadersRead, HttpContext.RequestAborted);
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning("Blood Bridge AI webhook returned {StatusCode}", (int)response.StatusCode);
                return StatusCode(502, new { success = false, message = "The AI service could not process the message. Please try again." });
            }
            using var document = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync(HttpContext.RequestAborted), cancellationToken: HttpContext.RequestAborted);
            answer = ExtractAnswer(document.RootElement);
            if (string.IsNullOrWhiteSpace(answer))
                return StatusCode(502, new { success = false, message = "The AI service returned an empty response. Please try again." });
        }
        catch (OperationCanceledException) when (HttpContext.RequestAborted.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to call Blood Bridge AI webhook");
            return StatusCode(502, new { success = false, message = "Could not connect to the AI service. Check that n8n is running and try again." });
        }

        var now = DateTime.UtcNow;
        _db.ChatMessages.Add(new ChatMessage { ConversationId = conversation.Id, Role = "user", Content = message, CreatedAt = now });
        _db.ChatMessages.Add(new ChatMessage { ConversationId = conversation.Id, Role = "assistant", Content = answer, CreatedAt = now.AddMilliseconds(1) });
        if (conversation.Title == "New conversation")
            conversation.Title = message.Length <= 70 ? message : message[..67] + "…";
        conversation.UpdatedAt = now;
        await _db.SaveChangesAsync();

        return Json(new { success = true, conversationId = conversation.Id, title = conversation.Title, answer, createdAt = now });
    }

    [HttpPost("delete/{id:int}")]
    public async Task<IActionResult> DeleteConversation(int id)
    {
        if (!CanUseAssistant()) return Forbid();
        var userId = User.GetUserId();
        var conversation = await _db.ChatConversations
            .FirstOrDefaultAsync(c => c.Id == id && c.UserId == userId);
        if (conversation == null) return NotFound();
        _db.ChatConversations.Remove(conversation);
        await _db.SaveChangesAsync();
        return Json(new { success = true });
    }

    private bool CanUseAssistant() => Roles.All.Any(role => User.IsInRole(role));

    private string GetRoleKey() => Roles.All.FirstOrDefault(role => User.IsInRole(role)) ?? Roles.Donor;

    private static string ExtractAnswer(JsonElement element)
    {
        if (element.ValueKind == JsonValueKind.String) return element.GetString() ?? "";
        if (element.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in element.EnumerateArray())
            {
                var found = ExtractAnswer(item);
                if (!string.IsNullOrWhiteSpace(found)) return found;
            }
        }
        if (element.ValueKind == JsonValueKind.Object)
        {
            foreach (var key in new[] { "output", "answer", "response", "text", "content" })
            {
                if (element.TryGetProperty(key, out var value))
                {
                    var found = ExtractAnswer(value);
                    if (!string.IsNullOrWhiteSpace(found)) return found;
                }
            }
        }
        return "";
    }

    private async Task<object> GetNearbyHospitalsAsync(string userId, string roleKey)
    {
        // This feature currently applies to donors only
        if (roleKey != Roles.Donor)
        {
            return new
            {
                hasLocation = false,
                message = "Nearby hospital data is available for donors only.",
                hospitals = Array.Empty<object>()
            };
        }

        // Get the authenticated donor's saved location
        var donor = await _db.Donors
            .AsNoTracking()
            .Where(d => d.UserId == userId)
            .Select(d => new
            {
                d.Latitude,
                d.Longitude
            })
            .FirstOrDefaultAsync();

        // Check whether the donor has saved coordinates
        if (donor == null || !donor.Latitude.HasValue || !donor.Longitude.HasValue)
        {
            return new
            {
                hasLocation = false,
                message = "The donor location is not available.",
                hospitals = Array.Empty<object>()
            };
        }

        // Get verified hospitals only
        var hospitals = await _db.Hospitals
            .AsNoTracking()
            .Where(h => h.IsVerified)
            .Select(h => new
            {
                h.Id,
                h.Name,
                h.Address,
                h.Phone,
                h.Latitude,
                h.Longitude
            })
            .ToListAsync();

        // Calculate distance and sort by nearest
        var nearestHospitals = hospitals
            .Select(h => new
            {
                h.Id,
                h.Name,
                h.Address,
                h.Phone,
                // hospital coordinates
                latitude = h.Latitude,
                longitude = h.Longitude,
                DistanceKm = CalculateDistance(
                    donor.Latitude.Value,
                    donor.Longitude.Value,
                    h.Latitude,
                    h.Longitude
                )
            })
            .OrderBy(h => h.DistanceKm)
            .Take(5)
            .ToList();

        return new
        {
            hasLocation = true,
            hospitals = nearestHospitals
        };
    }

    private static double CalculateDistance(
        double lat1,
        double lon1,
        double lat2,
        double lon2)
    {
        const double EarthRadiusKm = 6371;

        var dLat = ToRadians(lat2 - lat1);
        var dLon = ToRadians(lon2 - lon1);

        var a =
            Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
            Math.Cos(ToRadians(lat1)) *
            Math.Cos(ToRadians(lat2)) *
            Math.Sin(dLon / 2) * Math.Sin(dLon / 2);

        var c = 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));

        return Math.Round(EarthRadiusKm * c, 2);
    }

    private static double ToRadians(double degrees)
    {
        return degrees * Math.PI / 180;
    }
}
