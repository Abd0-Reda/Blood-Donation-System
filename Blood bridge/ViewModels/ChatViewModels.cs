namespace BloodBridge.ViewModels;

public class ChatPageViewModel
{
    public string UserName { get; set; } = "";
    public string RoleName { get; set; } = "";
    public string RoleKey { get; set; } = "";
    public bool IsArabic { get; set; }
}

public class ChatSendRequest
{
    public int? ConversationId { get; set; }
    public string? Message { get; set; }
}
