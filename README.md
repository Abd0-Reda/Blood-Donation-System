
# 🚀 DEPI — Full-Stack .NET Projects

Welcome to my **DEPI (Digital Egypt Pioneers Initiative)** repository for the **Full-Stack .NET** track.  
This repository contains the practical projects built during the initiative, ranging from core **C# OOP** fundamentals to a full-stack **ASP.NET Core MVC (.NET 8)** web application.

---

## 📂 Repository Contents

| Project | Description | Tech Stack | Folder |
| :--- | :--- | :--- | :--- |
| **BloodBridge** | Full-stack Blood Bank & Donation Management System featuring RBAC, FEFO inventory tracking, geolocation search, donation caravans, and bilingual UI (EN/AR). | ASP.NET Core MVC (.NET 8), EF Core, SQL Server, Identity, ClosedXML | [`/Blood bridge`](./Blood%20bridge) |
| **Bank System (OOP)** | A compact Bank Management System applying core Object-Oriented Programming principles in C#. | C#, OOP | *(Bank System Folder)* |

---

## 🩸 1. BloodBridge — Blood Bank & Donation Management System

A full-stack web application built to streamline blood donation workflows, hospital inventory management, inter-hospital transfers, and donor coordination.

### Key Highlights
* **Role-Based Access Control (RBAC):** Dedicated dashboards and permissions for System Admins, Hospital Admins/Staff, and Donors.
* **FEFO Inventory Management:** Tracks blood units using First-Expired, First-Out allocation with an automated `ExpiryWatcher` background service.
* **Geolocation Search:** Uses bounding-box pre-filtering and the Haversine formula to locate nearby donors, hospitals, blood stock, and caravans.
* **Caravans & Notifications:** Create donation campaigns, auto-notify eligible donors, and export reports via ClosedXML.
* **Bilingual Support:** English and Arabic UI infrastructure.
* **Security:** Sensitive credentials (`appsettings.json`, webhook secrets) are excluded via `.gitignore`; use `appsettings.example.json` or User Secrets for local setup.

👉 **[View full BloodBridge documentation & setup instructions →](./Blood%20bridge/README.md)**

---

## 🏦 2. Bank Management System (OOP)

A lightweight console/OOP project designed to practice core software design concepts in C#, including:
* Encapsulation, Inheritance, Polymorphism, and Abstraction.
* Clean structuring of accounts, transactions, and banking operations.

---

## 🛠️ Core Technologies Across the Repo

* **Languages:** C#, SQL, HTML5, CSS3, JavaScript
* **Frameworks & Libraries:** .NET 8, ASP.NET Core MVC, Entity Framework Core, ASP.NET Core Identity, ClosedXML
* **Database:** Microsoft SQL Server
* **Concepts:** OOP, Layered/MVC Architecture, Dependency Injection, Async/Await, RBAC, Background Services

---

## ⚙️ Quick Start (BloodBridge)

```bash
git clone [https://github.com/Abd0-Reda/Blood-Donation-System.git](https://github.com/Abd0-Reda/Blood-Donation-System.git)
cd "Blood-Donation-System/Blood bridge"
