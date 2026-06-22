import { createBrowserRouter } from "react-router";
import PublicLayout from "./components/public/PublicLayout";
import Landing from "./pages/public/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import FeaturesPage from "./pages/public/FeaturesPage";
import PricingPage from "./pages/public/PricingPage";
import ContactPage from "./pages/public/ContactPage";
import AboutPage from "./pages/public/AboutPage";
import HelpPublicPage from "./pages/public/HelpPublicPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import Layout from "./components/Layout";
import HRDashboard from "./pages/HRDashboard";
import EmployeeDashboard from "./pages/EmployeeDashboard";
import TrainerDashboard from "./pages/trainer/TrainerDashboardPage";
import AdminDashboard from "./pages/AdminDashboard";
import CourseDetail from "./pages/CourseDetail";
import CoursePlayer from "./pages/CoursePlayer";
import {
  HRModuleSection,
  EmployeeModuleSection,
  TrainerModuleSection,
  AdminModuleSection,
} from "./pages/ModuleSectionWrappers";
import NotificationsPage from "./pages/NotificationsPage";
import SettingsPage from "./pages/SettingsPage";
import ProfilePage from "./pages/ProfilePage";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: PublicLayout,
    children: [
      { index: true, Component: Landing },
      { path: "login", Component: Login },
      { path: "register", Component: Register },
      { path: "features", Component: FeaturesPage },
      { path: "pricing", Component: PricingPage },
      { path: "contact", Component: ContactPage },
      { path: "about", Component: AboutPage },
      { path: "help", Component: HelpPublicPage },
      { path: "forgot-password", Component: ForgotPasswordPage },
    ],
  },
  {
    path: "/hr",
    Component: Layout,
    children: [
      { index: true, Component: HRDashboard },
      { path: ":section", Component: HRModuleSection },
    ],
  },
  {
    path: "/employee",
    Component: Layout,
    children: [
      { index: true, Component: EmployeeDashboard },
      { path: ":section", Component: EmployeeModuleSection },
    ],
  },
  {
    path: "/trainer",
    Component: Layout,
    children: [
      { index: true, Component: TrainerDashboard },
      { path: ":section", Component: TrainerModuleSection },
    ],
  },
  {
    path: "/admin",
    Component: Layout,
    children: [
      { index: true, Component: AdminDashboard },
      { path: ":section", Component: AdminModuleSection },
    ],
  },
  {
    path: "/course/:id",
    Component: Layout,
    children: [
      { index: true, Component: CourseDetail },
      { path: "player", Component: CoursePlayer },
    ],
  },
  {
    path: "/notifications",
    Component: Layout,
    children: [{ index: true, Component: NotificationsPage }],
  },
  {
    path: "/settings",
    Component: Layout,
    children: [{ index: true, Component: SettingsPage }],
  },
  {
    path: "/profile",
    Component: Layout,
    children: [{ index: true, Component: ProfilePage }],
  },
]);
