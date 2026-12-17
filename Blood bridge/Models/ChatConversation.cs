using System.ComponentModel.DataAnnotations;

namespace BloodBridge.Models;

public class ChatConversation
{
    public int Id { get; set; }

    [Required, MaxLength(450)]
    public string UserId { get; set; } = "";

    [Required, MaxLength(200)]
    public string Title { get; set; } = "New conversation";

    [Required, MaxLength(64)]
    public string RoleName { get; set; } = "";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<ChatMessage> Messages { get; set; } = new List<ChatMessage>();
}
