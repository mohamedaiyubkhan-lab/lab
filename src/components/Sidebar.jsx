
import React from "react";
import { NavLink, useNavigate } from "react-router-dom";

import {
  LayoutDashboard,
  FlaskConical,
  TestTube,
  FileCheck,
  FileBarChart,
  UserCog,
  Activity,
  LogOut
} from "lucide-react";
import "../styles/sidebar.css";

const menuItems = [
  { name: "Dashboard", path: "/", icon: LayoutDashboard },
  { name: "Sample Management", path: "/samples", icon: TestTube },
  { name: "Test Management", path: "/tests", icon: FlaskConical },
  { name: "Test Results", path: "/results", icon: FileCheck },
  { name: "Lab Reports", path: "/reports", icon: FileBarChart },
  { name: "Staff Management", path: "/staff", icon: UserCog }
];

function Sidebar() {
  const navigate = useNavigate();

  const handleLogout = () => {
    const confirmLogout = window.confirm(
      "Are you sure you want to logout?"
    );

    if (confirmLogout) {
      window.location.href = "http://localhost:5174/";
    }
  };

  return (
    <aside className="sidebar">

      <div className="sidebar-brand">
        <div className="brand-icon">
          <Activity size={25} />
        </div>

        <div>
          <h2>LabCare</h2>
          <span>Management System</span>
        </div>
      </div>

      <div className="sidebar-label">MAIN MENU</div>

      <nav className="sidebar-nav">
        {menuItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/"}
              className={({ isActive }) =>
                isActive ? "sidebar-link active" : "sidebar-link"
              }
            >
              <Icon size={19} />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Sidebar bottom section */}
      <div className="sidebar-bottom">

        <div className="sidebar-footer">
          <div className="sidebar-footer-icon">
            <FlaskConical size={20} />
          </div>

          <div>
            <strong>LabCare System</strong>
            <span>Version 1.0.0</span>
          </div>
        </div>

        <button
          type="button"
          className="sidebar-logout-btn"
          onClick={handleLogout}
        >
          <LogOut size={19} />
          <span>Logout</span>
        </button>

      </div>

    </aside>
  );
}

export default Sidebar;
