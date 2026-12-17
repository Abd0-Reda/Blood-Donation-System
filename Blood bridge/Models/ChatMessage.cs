using System.ComponentModel.DataAnnotations;

namespace BloodBridge.Models;

public class ChatMessage
{
    public long Id { get; set; }
    public int ConversationId { get; set; }
    public ChatConversation Conversation { get; set; } = null!;

    [Required, MaxLength(20)]
    public string Role { get; set; } = "user";

    [Required]
    public string Content { get; set; } = "";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
