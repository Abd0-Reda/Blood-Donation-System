
# 🩸 BloodBridge — Blood Bank & Donation Management System

**BloodBridge** is a full-stack **ASP.NET Core MVC (.NET 8)** web application built to streamline blood donation workflows, hospital blood inventory management, inter-hospital unit transfers, donation caravans, and donor coordination.

---

## ✨ Key Features

* **Role-Based Access Control (RBAC)**
  * **System Admin:** Manage hospitals, hospital admins, user accounts, donor change requests, contact messages, reports, and system-wide activity logs.
  * **Hospital Admin & Staff:** Manage blood unit inventory, process blood requests, coordinate inter-hospital transfers, organize donation caravans, and review donor requests.
  * **Donor:** Complete health screening, view donation history, find nearby hospitals and active caravans, track eligibility (90-day cycle), and submit profile change requests.
* **FEFO Inventory Management**
  * Tracks blood units across components and blood groups using **First-Expired, First-Out (FEFO)** allocation to minimize waste.
  * Automated **ExpiryWatcher** background service monitors expiring units, marks overdue requests, and completes past campaigns.
* **Geolocation & Nearby Search**
  * Uses bounding-box pre-filtering and the **Haversine formula** (`GeoHelper`) to locate nearby eligible donors, hospitals, blood stock, and donation caravans within a target radius.
* **Donation Caravans & Campaigns**
  * Create and manage donation campaigns, notify eligible donors automatically, and track attendance.
* **Notifications, Reports & Audit Logging**
  * Role-based in-app notifications, Excel/analytics report exports (`ClosedXML`), and activity auditing (`ActivityLogger`).
* **Bilingual Support (EN / AR)**
  * Built-in localization and translation infrastructure supporting English and Arabic interfaces.
* **Optional AI Assistant Integration**
  * Includes a chat interface (`ChatController`) ready to connect to an external webhook (e.g., n8n / AI workflow) configured via `appsettings.json` or User Secrets.

---

## 🛠️ Tech Stack

* **Backend:** C#, ASP.NET Core MVC (.NET 8.0)
* **ORM & Database:** Entity Framework Core, SQL Server
* **Authentication & Security:** ASP.NET Core Identity (Role-Based Authorization)
* **Frontend:** Razor Views (`.cshtml`), HTML5, CSS3, JavaScript
* **Exporting & Utilities:** ClosedXML (Excel reports), BackgroundService (`ExpiryWatcher`)

---

## 📁 Project Structure

```text
BloodBridge/
├── Controllers/       # MVC Controllers (Admin, Hospital, Donor, Inventory, Caravans, etc.)
├── Data/              # AppDbContext & SeedData initialization
├── Infrastructure/    # Localization, Translations & helper providers
├── Models/            # Entity models & Enums
├── Services/          # Business logic (UnitService, ExpiryWatcher, NearbySearchService, etc.)
├── ViewModels/        # Strongly-typed ViewModels
├── Views/             # Razor UI views organized by role/feature
├── wwwroot/           # Static assets (CSS, JS, images)
├── appsettings.example.json
└── Program.cs
