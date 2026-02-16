import React, { useState, useEffect, useCallback, createContext, useContext } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation, Link } from "react-router-dom";
import axios from "axios";
import { Toaster, toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { 
  Play, Square, RotateCcw, Plus, Server, Users, DollarSign, 
  Activity, Terminal, LogOut, Settings, Shield, Trash2, 
  CreditCard, TrendingUp, Zap, Cpu, HardDrive, Wifi, Eye, 
  EyeOff, ChevronRight, Menu, X, Home, Key, UserPlus, Edit,
  Ban, CheckCircle, AlertTriangle, RefreshCw
} from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Auth Context
const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const login = async (email, password) => {
    const response = await axios.post(`${API}/auth/login`, { email, password });
    const { access_token, refresh_token } = response.data;
    localStorage.setItem("access_token", access_token);
    localStorage.setItem("refresh_token", refresh_token);
    await fetchUser();
    return true;
  };

  const register = async (email, password) => {
    const response = await axios.post(`${API}/auth/register`, { email, password });
    const { access_token, refresh_token } = response.data;
    localStorage.setItem("access_token", access_token);
    localStorage.setItem("refresh_token", refresh_token);
    await fetchUser();
    return true;
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem("refresh_token");
    if (refreshToken) {
      try {
        await axios.post(`${API}/auth/logout`, { refresh_token: refreshToken }, {
          headers: { Authorization: `Bearer ${localStorage.getItem("access_token")}` }
        });
      } catch (e) {
        console.error("Logout error:", e);
      }
    }
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    setUser(null);
  };

  const fetchUser = async () => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const response = await axios.get(`${API}/users/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUser(response.data);
    } catch (e) {
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      setUser(null);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchUser();
  }, []);

  const value = {
    user,
    login,
    register,
    logout,
    loading,
    refreshUser: fetchUser,
    isAdmin: user?.role === "admin"
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// API helper
const api = axios.create({ baseURL: API });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Protected Route
const ProtectedRoute = ({ children, adminOnly = false }) => {
  const { user, loading, isAdmin } = useAuth();
  
  if (loading) {
    return <LoadingScreen />;
  }
  
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  
  if (adminOnly && !isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }
  
  return children;
};

// Loading Screen
const LoadingScreen = () => (
  <div className="min-h-screen bg-[#09090B] flex items-center justify-center">
    <div className="text-center">
      <div className="w-16 h-16 border-2 border-[#00FF94] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
      <p className="text-zinc-400 font-mono text-sm">LOADING SYSTEM...</p>
    </div>
  </div>
);

// Sidebar Component
const Sidebar = () => {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const navItems = [
    { path: "/dashboard", icon: Home, label: "Dashboard" },
    { path: "/servers", icon: Server, label: "My Servers" },
    { path: "/billing", icon: CreditCard, label: "Billing" },
  ];

  const adminItems = [
    { path: "/admin/users", icon: Users, label: "Users" },
    { path: "/admin/servers", icon: Server, label: "All Servers" },
    { path: "/admin/invoices", icon: DollarSign, label: "Invoices" },
  ];

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <aside className={`fixed left-0 top-0 h-full bg-[#121214] border-r border-white/10 z-50 transition-all duration-300 ${collapsed ? 'w-16' : 'w-64'}`}>
      <div className="flex flex-col h-full">
        {/* Logo */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-white/10">
          {!collapsed && (
            <div className="flex items-center gap-2">
              <Zap className="w-6 h-6 text-[#00FF94]" />
              <span className="font-heading font-bold text-white">PROTOCOL 7</span>
            </div>
          )}
          <button 
            onClick={() => setCollapsed(!collapsed)}
            className="p-2 hover:bg-white/5 rounded transition-colors"
          >
            {collapsed ? <ChevronRight className="w-4 h-4 text-zinc-400" /> : <X className="w-4 h-4 text-zinc-400" />}
          </button>
        </div>

        {/* Nav Items */}
        <nav className="flex-1 py-4 px-2 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 px-3 py-2.5 rounded transition-all ${
                location.pathname === item.path
                  ? 'bg-[#00FF94]/10 text-[#00FF94] border-l-2 border-[#00FF94]'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {!collapsed && <span className="font-medium text-sm">{item.label}</span>}
            </Link>
          ))}

          {isAdmin && (
            <>
              <div className={`pt-4 pb-2 ${collapsed ? 'hidden' : ''}`}>
                <span className="px-3 text-xs font-mono text-zinc-600 uppercase tracking-wider">Admin</span>
              </div>
              {adminItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded transition-all ${
                    location.pathname === item.path
                      ? 'bg-[#FF0055]/10 text-[#FF0055] border-l-2 border-[#FF0055]'
                      : 'text-zinc-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <item.icon className="w-5 h-5 flex-shrink-0" />
                  {!collapsed && <span className="font-medium text-sm">{item.label}</span>}
                </Link>
              ))}
            </>
          )}
        </nav>

        {/* User */}
        <div className="p-4 border-t border-white/10">
          {!collapsed && (
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded bg-gradient-to-br from-[#00FF94] to-[#00CCFF] flex items-center justify-center">
                <span className="text-black font-bold text-sm">{user?.email?.[0]?.toUpperCase()}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white text-sm font-medium truncate">{user?.email}</p>
                <p className="text-[#00FF94] text-xs font-mono">${user?.balance?.toFixed(2)}</p>
              </div>
            </div>
          )}
          <button
            onClick={handleLogout}
            className={`flex items-center gap-2 px-3 py-2 w-full text-zinc-400 hover:text-[#FF0055] hover:bg-[#FF0055]/10 rounded transition-all ${collapsed ? 'justify-center' : ''}`}
          >
            <LogOut className="w-4 h-4" />
            {!collapsed && <span className="text-sm">Logout</span>}
          </button>
        </div>
      </div>
    </aside>
  );
};

// Layout
const Layout = ({ children }) => {
  return (
    <div className="min-h-screen bg-[#09090B]">
      <Sidebar />
      <main className="ml-64 min-h-screen">
        {children}
      </main>
    </div>
  );
};

// Login Page
const LoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) navigate("/dashboard");
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      toast.success("Welcome back, operator");
      navigate("/dashboard");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Authentication failed");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#09090B] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background grid */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#27272a_1px,transparent_1px),linear-gradient(to_bottom,#27272a_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-20" />
      
      <div className="w-full max-w-md relative z-10">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-4">
            <Zap className="w-10 h-10 text-[#00FF94]" />
            <span className="font-heading font-black text-3xl text-white tracking-tight">PROTOCOL 7</span>
          </div>
          <p className="text-zinc-500 font-mono text-sm">GAME SERVER HOSTING PLATFORM</p>
        </div>

        <Card className="bg-zinc-900/50 border-white/10 rounded-none relative overflow-hidden">
          <div className="absolute top-0 left-0 w-5 h-5 border-l-2 border-t-2 border-white/20" />
          <div className="absolute bottom-0 right-0 w-5 h-5 border-r-2 border-b-2 border-white/20" />
          
          <CardHeader className="pb-4">
            <CardTitle className="text-white font-heading text-xl">SYSTEM ACCESS</CardTitle>
            <CardDescription className="text-zinc-500 font-mono text-xs">Enter your credentials to continue</CardDescription>
          </CardHeader>
          
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-zinc-400 text-xs font-mono uppercase tracking-wider">Email</Label>
                <Input
                  data-testid="login-email-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="bg-black/50 border-zinc-800 text-white placeholder:text-zinc-600 focus:border-[#00FF94] focus:ring-1 focus:ring-[#00FF94] rounded-none font-mono h-12"
                  placeholder="operator@protocol7.net"
                  required
                />
              </div>
              
              <div className="space-y-2">
                <Label className="text-zinc-400 text-xs font-mono uppercase tracking-wider">Password</Label>
                <div className="relative">
                  <Input
                    data-testid="login-password-input"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-black/50 border-zinc-800 text-white placeholder:text-zinc-600 focus:border-[#00FF94] focus:ring-1 focus:ring-[#00FF94] rounded-none font-mono h-12 pr-12"
                    placeholder="••••••••"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>
            </CardContent>
            
            <CardFooter className="flex-col gap-4">
              <Button
                data-testid="login-submit-btn"
                type="submit"
                disabled={loading}
                className="w-full bg-[#00FF94] text-black hover:bg-[#33FFAC] font-heading font-bold uppercase tracking-widest text-sm h-12 rounded-none transition-all hover:shadow-[0_0_20px_rgba(0,255,148,0.4)]"
              >
                {loading ? "AUTHENTICATING..." : "ACCESS SYSTEM"}
              </Button>
              
              <p className="text-zinc-500 text-sm">
                New operator?{" "}
                <Link to="/register" className="text-[#00FF94] hover:underline">
                  Request Access
                </Link>
              </p>
            </CardFooter>
          </form>
        </Card>
        
        {/* Demo credentials */}
        <div className="mt-6 p-4 bg-zinc-900/30 border border-white/5 rounded-none">
          <p className="text-zinc-500 text-xs font-mono mb-2">DEMO CREDENTIALS:</p>
          <p className="text-zinc-400 text-xs font-mono">admin@gamehost.com / admin123</p>
        </div>
      </div>
    </div>
  );
};

// Register Page
const RegisterPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { register, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) navigate("/dashboard");
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      await register(email, password);
      toast.success("Account created! Welcome to Protocol 7");
      navigate("/dashboard");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Registration failed");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#09090B] flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#27272a_1px,transparent_1px),linear-gradient(to_bottom,#27272a_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-20" />
      
      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-4">
            <Zap className="w-10 h-10 text-[#00FF94]" />
            <span className="font-heading font-black text-3xl text-white tracking-tight">PROTOCOL 7</span>
          </div>
          <p className="text-zinc-500 font-mono text-sm">CREATE NEW OPERATOR ACCOUNT</p>
        </div>

        <Card className="bg-zinc-900/50 border-white/10 rounded-none relative overflow-hidden">
          <div className="absolute top-0 left-0 w-5 h-5 border-l-2 border-t-2 border-white/20" />
          <div className="absolute bottom-0 right-0 w-5 h-5 border-r-2 border-b-2 border-white/20" />
          
          <CardHeader className="pb-4">
            <CardTitle className="text-white font-heading text-xl">REQUEST ACCESS</CardTitle>
            <CardDescription className="text-zinc-500 font-mono text-xs">Register for a new account</CardDescription>
          </CardHeader>
          
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-zinc-400 text-xs font-mono uppercase tracking-wider">Email</Label>
                <Input
                  data-testid="register-email-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="bg-black/50 border-zinc-800 text-white placeholder:text-zinc-600 focus:border-[#00FF94] focus:ring-1 focus:ring-[#00FF94] rounded-none font-mono h-12"
                  placeholder="your@email.com"
                  required
                />
              </div>
              
              <div className="space-y-2">
                <Label className="text-zinc-400 text-xs font-mono uppercase tracking-wider">Password</Label>
                <Input
                  data-testid="register-password-input"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="bg-black/50 border-zinc-800 text-white placeholder:text-zinc-600 focus:border-[#00FF94] focus:ring-1 focus:ring-[#00FF94] rounded-none font-mono h-12"
                  placeholder="••••••••"
                  minLength={6}
                  required
                />
              </div>
              
              <div className="space-y-2">
                <Label className="text-zinc-400 text-xs font-mono uppercase tracking-wider">Confirm Password</Label>
                <Input
                  data-testid="register-confirm-password-input"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="bg-black/50 border-zinc-800 text-white placeholder:text-zinc-600 focus:border-[#00FF94] focus:ring-1 focus:ring-[#00FF94] rounded-none font-mono h-12"
                  placeholder="••••••••"
                  required
                />
              </div>
            </CardContent>
            
            <CardFooter className="flex-col gap-4">
              <Button
                data-testid="register-submit-btn"
                type="submit"
                disabled={loading}
                className="w-full bg-[#00FF94] text-black hover:bg-[#33FFAC] font-heading font-bold uppercase tracking-widest text-sm h-12 rounded-none transition-all hover:shadow-[0_0_20px_rgba(0,255,148,0.4)]"
              >
                {loading ? "CREATING ACCOUNT..." : "CREATE ACCOUNT"}
              </Button>
              
              <p className="text-zinc-500 text-sm">
                Already have access?{" "}
                <Link to="/login" className="text-[#00FF94] hover:underline">
                  Login
                </Link>
              </p>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  );
};

// Dashboard Page
const DashboardPage = () => {
  const { user, refreshUser } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await api.get("/users/dashboard");
        setStats(response.data);
      } catch (err) {
        toast.error("Failed to load dashboard");
      }
      setLoading(false);
    };
    fetchStats();
  }, []);

  if (loading) return <LoadingScreen />;

  return (
    <Layout>
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-heading font-bold text-white">COMMAND CENTER</h1>
            <p className="text-zinc-500 font-mono text-sm mt-1">System operational • All services online</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 bg-[#00FF94] rounded-full animate-pulse" />
            <span className="text-[#00FF94] font-mono text-sm">LIVE</span>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            icon={Server}
            label="Total Servers"
            value={stats?.total_servers || 0}
            color="#00FF94"
          />
          <StatCard
            icon={Activity}
            label="Running"
            value={stats?.running_servers || 0}
            color="#00CCFF"
          />
          <StatCard
            icon={DollarSign}
            label="Balance"
            value={`$${user?.balance?.toFixed(2) || '0.00'}`}
            color="#FAFF00"
          />
          <StatCard
            icon={TrendingUp}
            label="Total Spent"
            value={`$${stats?.total_spent?.toFixed(2) || '0.00'}`}
            color="#FF0055"
          />
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="bg-zinc-900/50 border-white/10 rounded-none relative overflow-hidden">
            <div className="absolute top-0 left-0 w-5 h-5 border-l-2 border-t-2 border-white/20" />
            <div className="absolute bottom-0 right-0 w-5 h-5 border-r-2 border-b-2 border-white/20" />
            <CardHeader>
              <CardTitle className="text-white font-heading flex items-center gap-2">
                <Zap className="w-5 h-5 text-[#00FF94]" />
                Quick Deploy
              </CardTitle>
              <CardDescription className="text-zinc-500">Launch a new game server in seconds</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <Link to="/servers?create=minecraft">
                  <div className="p-4 bg-black/30 border border-white/10 hover:border-[#00FF94]/50 transition-all cursor-pointer group">
                    <img src="https://images.unsplash.com/photo-1665047918080-8ae013c05561?auto=format&fit=crop&w=200&q=80" alt="Minecraft" className="w-full h-24 object-cover mb-3 grayscale group-hover:grayscale-0 transition-all" />
                    <p className="text-white font-medium">Minecraft</p>
                    <p className="text-zinc-500 text-xs font-mono">Java Edition</p>
                  </div>
                </Link>
                <Link to="/servers?create=cs2">
                  <div className="p-4 bg-black/30 border border-white/10 hover:border-[#00FF94]/50 transition-all cursor-pointer group">
                    <img src="https://images.unsplash.com/photo-1575489187518-492f473e24de?auto=format&fit=crop&w=200&q=80" alt="CS2" className="w-full h-24 object-cover mb-3 grayscale group-hover:grayscale-0 transition-all" />
                    <p className="text-white font-medium">Counter-Strike 2</p>
                    <p className="text-zinc-500 text-xs font-mono">Dedicated Server</p>
                  </div>
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900/50 border-white/10 rounded-none relative overflow-hidden">
            <div className="absolute top-0 left-0 w-5 h-5 border-l-2 border-t-2 border-white/20" />
            <div className="absolute bottom-0 right-0 w-5 h-5 border-r-2 border-b-2 border-white/20" />
            <CardHeader>
              <CardTitle className="text-white font-heading flex items-center gap-2">
                <Terminal className="w-5 h-5 text-[#00CCFF]" />
                System Status
              </CardTitle>
              <CardDescription className="text-zinc-500">Real-time infrastructure metrics</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-zinc-400">CPU Usage</span>
                  <span className="text-[#00FF94] font-mono">23%</span>
                </div>
                <Progress value={23} className="h-2 bg-black/50" />
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-zinc-400">Memory</span>
                  <span className="text-[#00CCFF] font-mono">45%</span>
                </div>
                <Progress value={45} className="h-2 bg-black/50" />
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-zinc-400">Network</span>
                  <span className="text-[#FAFF00] font-mono">12ms</span>
                </div>
                <Progress value={12} className="h-2 bg-black/50" />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
};

// Stat Card Component
const StatCard = ({ icon: Icon, label, value, color }) => (
  <Card className="bg-zinc-900/50 border-white/10 rounded-none relative overflow-hidden group hover:border-white/20 transition-colors">
    <div className="absolute top-0 left-0 w-4 h-4 border-l-2 border-t-2 border-white/20" />
    <div className="absolute bottom-0 right-0 w-4 h-4 border-r-2 border-b-2 border-white/20" />
    <CardContent className="p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-zinc-500 text-xs font-mono uppercase tracking-wider">{label}</p>
          <p className="text-2xl font-heading font-bold text-white mt-1">{value}</p>
        </div>
        <div className="w-12 h-12 rounded flex items-center justify-center" style={{ backgroundColor: `${color}15` }}>
          <Icon className="w-6 h-6" style={{ color }} />
        </div>
      </div>
    </CardContent>
  </Card>
);

// Servers Page
const ServersPage = () => {
  const [servers, setServers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const fetchServers = async () => {
    try {
      const response = await api.get("/servers");
      setServers(response.data);
    } catch (err) {
      toast.error("Failed to load servers");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchServers();
  }, []);

  const handleAction = async (serverId, action) => {
    try {
      await api.post(`/servers/${serverId}/action`, { action });
      toast.success(`Server ${action} initiated`);
      fetchServers();
    } catch (err) {
      toast.error(err.response?.data?.detail || `Failed to ${action} server`);
    }
  };

  const handleDelete = async (serverId) => {
    if (!window.confirm("Are you sure you want to delete this server?")) return;
    try {
      await api.delete(`/servers/${serverId}`);
      toast.success("Server deleted");
      fetchServers();
    } catch (err) {
      toast.error("Failed to delete server");
    }
  };

  if (loading) return <LoadingScreen />;

  return (
    <Layout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-heading font-bold text-white">MY SERVERS</h1>
            <p className="text-zinc-500 font-mono text-sm mt-1">{servers.length} servers deployed</p>
          </div>
          <Button
            data-testid="create-server-btn"
            onClick={() => setShowCreate(true)}
            className="bg-[#00FF94] text-black hover:bg-[#33FFAC] font-heading font-bold uppercase tracking-widest text-sm rounded-none"
          >
            <Plus className="w-4 h-4 mr-2" />
            Deploy Server
          </Button>
        </div>

        {servers.length === 0 ? (
          <Card className="bg-zinc-900/50 border-white/10 rounded-none">
            <CardContent className="py-16 text-center">
              <Server className="w-16 h-16 text-zinc-700 mx-auto mb-4" />
              <h3 className="text-white font-heading text-xl mb-2">No Servers Deployed</h3>
              <p className="text-zinc-500 mb-6">Deploy your first game server to get started</p>
              <Button
                onClick={() => setShowCreate(true)}
                className="bg-[#00FF94] text-black hover:bg-[#33FFAC] font-heading font-bold uppercase tracking-widest text-sm rounded-none"
              >
                <Plus className="w-4 h-4 mr-2" />
                Deploy Server
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {servers.map((server) => (
              <ServerCard
                key={server.id}
                server={server}
                onAction={handleAction}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}

        <CreateServerDialog
          open={showCreate}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false);
            fetchServers();
          }}
        />
      </div>
    </Layout>
  );
};

// Server Card Component
const ServerCard = ({ server, onAction, onDelete }) => {
  const [showConsole, setShowConsole] = useState(false);
  const statusColors = {
    running: "#00FF94",
    stopped: "#FF0055",
    starting: "#FAFF00",
    stopping: "#FAFF00",
    error: "#FF0055"
  };

  const gameIcons = {
    minecraft: "https://images.unsplash.com/photo-1665047918080-8ae013c05561?auto=format&fit=crop&w=100&q=80",
    cs2: "https://images.unsplash.com/photo-1575489187518-492f473e24de?auto=format&fit=crop&w=100&q=80",
    custom: "https://images.unsplash.com/photo-1635340038191-96eea7fbd056?auto=format&fit=crop&w=100&q=80"
  };

  return (
    <>
      <Card className="bg-zinc-900/50 border-white/10 rounded-none relative overflow-hidden group hover:border-white/20 transition-colors">
        <div className="absolute top-0 left-0 w-5 h-5 border-l-2 border-t-2 border-white/20" />
        <div className="absolute bottom-0 right-0 w-5 h-5 border-r-2 border-b-2 border-white/20" />
        
        <CardContent className="p-4">
          <div className="flex gap-4">
            <img
              src={gameIcons[server.game_type] || gameIcons.custom}
              alt={server.game_type}
              className="w-20 h-20 object-cover rounded-none"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-white font-heading font-bold text-lg truncate">{server.name}</h3>
                <Badge
                  className="rounded-none text-xs font-mono uppercase"
                  style={{
                    backgroundColor: `${statusColors[server.status]}15`,
                    color: statusColors[server.status],
                    borderColor: `${statusColors[server.status]}30`
                  }}
                >
                  {server.status}
                </Badge>
              </div>
              
              <div className="grid grid-cols-3 gap-2 text-xs mb-4">
                <div>
                  <span className="text-zinc-500 font-mono">PORT</span>
                  <p className="text-white font-mono">{server.port}</p>
                </div>
                <div>
                  <span className="text-zinc-500 font-mono">RAM</span>
                  <p className="text-white font-mono">{server.ram_limit}MB</p>
                </div>
                <div>
                  <span className="text-zinc-500 font-mono">COST</span>
                  <p className="text-[#00FF94] font-mono">${server.price_per_day}/day</p>
                </div>
              </div>

              <div className="flex gap-2">
                {server.status === "running" ? (
                  <>
                    <Button
                      data-testid={`stop-server-${server.id}`}
                      size="sm"
                      variant="outline"
                      onClick={() => onAction(server.id, "stop")}
                      className="border-[#FF0055] text-[#FF0055] hover:bg-[#FF0055]/10 rounded-none font-mono text-xs"
                    >
                      <Square className="w-3 h-3 mr-1" />
                      Stop
                    </Button>
                    <Button
                      data-testid={`restart-server-${server.id}`}
                      size="sm"
                      variant="outline"
                      onClick={() => onAction(server.id, "restart")}
                      className="border-zinc-600 text-zinc-400 hover:bg-white/5 rounded-none font-mono text-xs"
                    >
                      <RotateCcw className="w-3 h-3 mr-1" />
                      Restart
                    </Button>
                  </>
                ) : (
                  <Button
                    data-testid={`start-server-${server.id}`}
                    size="sm"
                    onClick={() => onAction(server.id, "start")}
                    className="bg-[#00FF94] text-black hover:bg-[#33FFAC] rounded-none font-mono text-xs"
                    disabled={server.status === "starting" || server.status === "stopping"}
                  >
                    <Play className="w-3 h-3 mr-1" />
                    Start
                  </Button>
                )}
                <Button
                  data-testid={`console-server-${server.id}`}
                  size="sm"
                  variant="outline"
                  onClick={() => setShowConsole(true)}
                  className="border-[#00CCFF] text-[#00CCFF] hover:bg-[#00CCFF]/10 rounded-none font-mono text-xs"
                >
                  <Terminal className="w-3 h-3 mr-1" />
                  Console
                </Button>
                <Button
                  data-testid={`delete-server-${server.id}`}
                  size="sm"
                  variant="outline"
                  onClick={() => onDelete(server.id)}
                  className="border-zinc-700 text-zinc-500 hover:bg-[#FF0055]/10 hover:text-[#FF0055] hover:border-[#FF0055] rounded-none font-mono text-xs ml-auto"
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <ServerConsoleDialog
        server={server}
        open={showConsole}
        onClose={() => setShowConsole(false)}
      />
    </>
  );
};

// Create Server Dialog
const CreateServerDialog = ({ open, onClose, onCreated }) => {
  const [name, setName] = useState("");
  const [gameType, setGameType] = useState("minecraft");
  const [port, setPort] = useState("25565");
  const [ramLimit, setRamLimit] = useState("1024");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post("/servers", {
        name,
        game_type: gameType,
        port: parseInt(port),
        ram_limit: parseInt(ramLimit)
      });
      toast.success("Server created successfully");
      onCreated();
      setName("");
      setPort("25565");
      setRamLimit("1024");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to create server");
    }
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-zinc-900 border-white/10 rounded-none max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white font-heading">Deploy New Server</DialogTitle>
          <DialogDescription className="text-zinc-500 font-mono text-xs">
            Configure your new game server
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label className="text-zinc-400 text-xs font-mono uppercase tracking-wider">Server Name</Label>
            <Input
              data-testid="create-server-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="bg-black/50 border-zinc-800 text-white focus:border-[#00FF94] rounded-none font-mono"
              placeholder="my-awesome-server"
              required
            />
          </div>

          <div className="space-y-2">
            <Label className="text-zinc-400 text-xs font-mono uppercase tracking-wider">Game Type</Label>
            <Select value={gameType} onValueChange={setGameType}>
              <SelectTrigger data-testid="create-server-game-type" className="bg-black/50 border-zinc-800 text-white rounded-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-800">
                <SelectItem value="minecraft">Minecraft</SelectItem>
                <SelectItem value="cs2">Counter-Strike 2</SelectItem>
                <SelectItem value="custom">Custom</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-zinc-400 text-xs font-mono uppercase tracking-wider">Port</Label>
              <Input
                data-testid="create-server-port"
                type="number"
                value={port}
                onChange={(e) => setPort(e.target.value)}
                className="bg-black/50 border-zinc-800 text-white focus:border-[#00FF94] rounded-none font-mono"
                min="10000"
                max="65535"
                required
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400 text-xs font-mono uppercase tracking-wider">RAM (MB)</Label>
              <Select value={ramLimit} onValueChange={setRamLimit}>
                <SelectTrigger data-testid="create-server-ram" className="bg-black/50 border-zinc-800 text-white rounded-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-900 border-zinc-800">
                  <SelectItem value="512">512 MB</SelectItem>
                  <SelectItem value="1024">1 GB</SelectItem>
                  <SelectItem value="2048">2 GB</SelectItem>
                  <SelectItem value="4096">4 GB</SelectItem>
                  <SelectItem value="8192">8 GB</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="p-3 bg-black/30 border border-white/10">
            <div className="flex justify-between text-sm">
              <span className="text-zinc-400">Estimated cost:</span>
              <span className="text-[#00FF94] font-mono font-bold">
                ${((parseInt(ramLimit) / 1024) * 5).toFixed(2)}/day
              </span>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="border-zinc-700 text-zinc-400 rounded-none"
            >
              Cancel
            </Button>
            <Button
              data-testid="create-server-submit"
              type="submit"
              disabled={loading}
              className="bg-[#00FF94] text-black hover:bg-[#33FFAC] rounded-none font-heading font-bold"
            >
              {loading ? "Deploying..." : "Deploy Server"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

// Server Console Dialog
const ServerConsoleDialog = ({ server, open, onClose }) => {
  const [logs, setLogs] = useState([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!open || !server) return;

    // Fetch initial logs
    const fetchLogs = async () => {
      try {
        const response = await api.get(`/servers/${server.id}/logs`);
        setLogs(response.data.logs || []);
      } catch (err) {
        console.error("Failed to fetch logs:", err);
      }
    };

    fetchLogs();

    // Connect WebSocket
    const token = localStorage.getItem("access_token");
    const wsUrl = BACKEND_URL.replace(/^http/, "ws");
    const ws = new WebSocket(`${wsUrl}/ws/console/${server.id}?token=${token}`);

    ws.onopen = () => {
      setConnected(true);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "log") {
          setLogs((prev) => [...prev.slice(-499), data.data]);
        }
      } catch (e) {
        console.error("WebSocket parse error:", e);
      }
    };

    ws.onclose = () => {
      setConnected(false);
    };

    ws.onerror = (err) => {
      console.error("WebSocket error:", err);
      setConnected(false);
    };

    return () => {
      ws.close();
    };
  }, [open, server]);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-zinc-900 border-white/10 rounded-none max-w-4xl max-h-[80vh]">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="text-white font-heading flex items-center gap-2">
                <Terminal className="w-5 h-5 text-[#00CCFF]" />
                Console: {server?.name}
              </DialogTitle>
              <DialogDescription className="text-zinc-500 font-mono text-xs">
                Real-time server output
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${connected ? 'bg-[#00FF94] animate-pulse' : 'bg-[#FF0055]'}`} />
              <span className="text-xs font-mono" style={{ color: connected ? '#00FF94' : '#FF0055' }}>
                {connected ? 'CONNECTED' : 'DISCONNECTED'}
              </span>
            </div>
          </div>
        </DialogHeader>

        <div className="relative">
          {/* Scanline effect */}
          <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(255,255,255,0.03)_50%,transparent_50%)] bg-[size:100%_4px] pointer-events-none z-10" />
          
          <ScrollArea className="h-[400px] bg-black border border-white/10">
            <div className="p-4 font-mono text-sm space-y-1">
              {logs.length === 0 ? (
                <p className="text-zinc-600">Waiting for logs...</p>
              ) : (
                logs.map((log, i) => (
                  <div key={i} className="text-[#00FF94] break-all leading-relaxed">
                    {log}
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// Billing Page
const BillingPage = () => {
  const { user, refreshUser } = useAuth();
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showDeposit, setShowDeposit] = useState(false);

  const fetchInvoices = async () => {
    try {
      const response = await api.get("/billing/invoices");
      setInvoices(response.data);
    } catch (err) {
      toast.error("Failed to load invoices");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  if (loading) return <LoadingScreen />;

  return (
    <Layout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-heading font-bold text-white">BILLING</h1>
            <p className="text-zinc-500 font-mono text-sm mt-1">Manage your balance and transactions</p>
          </div>
        </div>

        {/* Balance Card */}
        <Card className="bg-zinc-900/50 border-white/10 rounded-none relative overflow-hidden">
          <div className="absolute top-0 left-0 w-5 h-5 border-l-2 border-t-2 border-[#00FF94]/50" />
          <div className="absolute bottom-0 right-0 w-5 h-5 border-r-2 border-b-2 border-[#00FF94]/50" />
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-zinc-500 font-mono text-xs uppercase tracking-wider mb-2">Available Balance</p>
                <p className="text-5xl font-heading font-black text-[#00FF94]">
                  ${user?.balance?.toFixed(2)}
                </p>
              </div>
              <Button
                data-testid="deposit-btn"
                onClick={() => setShowDeposit(true)}
                className="bg-[#00FF94] text-black hover:bg-[#33FFAC] font-heading font-bold uppercase tracking-widest text-sm rounded-none h-12 px-8"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Funds
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Invoices Table */}
        <Card className="bg-zinc-900/50 border-white/10 rounded-none">
          <CardHeader>
            <CardTitle className="text-white font-heading">Transaction History</CardTitle>
          </CardHeader>
          <CardContent>
            {invoices.length === 0 ? (
              <div className="text-center py-8">
                <CreditCard className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
                <p className="text-zinc-500">No transactions yet</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="border-white/10 hover:bg-transparent">
                    <TableHead className="text-zinc-500 font-mono text-xs">ID</TableHead>
                    <TableHead className="text-zinc-500 font-mono text-xs">Type</TableHead>
                    <TableHead className="text-zinc-500 font-mono text-xs">Amount</TableHead>
                    <TableHead className="text-zinc-500 font-mono text-xs">Description</TableHead>
                    <TableHead className="text-zinc-500 font-mono text-xs">Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((invoice) => (
                    <TableRow key={invoice.id} className="border-white/10 hover:bg-white/5">
                      <TableCell className="text-white font-mono text-sm">#{invoice.id}</TableCell>
                      <TableCell>
                        <Badge
                          className="rounded-none text-xs font-mono uppercase"
                          style={{
                            backgroundColor: invoice.type === "deposit" ? "#00FF9415" : "#FF005515",
                            color: invoice.type === "deposit" ? "#00FF94" : "#FF0055",
                            borderColor: invoice.type === "deposit" ? "#00FF9430" : "#FF005530"
                          }}
                        >
                          {invoice.type}
                        </Badge>
                      </TableCell>
                      <TableCell className={`font-mono font-bold ${invoice.type === "deposit" ? "text-[#00FF94]" : "text-[#FF0055]"}`}>
                        {invoice.type === "deposit" ? "+" : "-"}${invoice.amount.toFixed(2)}
                      </TableCell>
                      <TableCell className="text-zinc-400 text-sm">{invoice.description || "-"}</TableCell>
                      <TableCell className="text-zinc-500 font-mono text-xs">
                        {new Date(invoice.created_at).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <DepositDialog
          open={showDeposit}
          onClose={() => setShowDeposit(false)}
          onSuccess={() => {
            setShowDeposit(false);
            refreshUser();
            fetchInvoices();
          }}
        />
      </div>
    </Layout>
  );
};

// Deposit Dialog
const DepositDialog = ({ open, onClose, onSuccess }) => {
  const [amount, setAmount] = useState("50");
  const [cardNumber, setCardNumber] = useState("4242424242424242");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post("/billing/deposit", {
        amount: parseFloat(amount),
        card_number: cardNumber.replace(/\s/g, "")
      });
      toast.success("Deposit successful!");
      onSuccess();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Deposit failed");
    }
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-zinc-900 border-white/10 rounded-none max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white font-heading">Add Funds</DialogTitle>
          <DialogDescription className="text-zinc-500 font-mono text-xs">
            Mock payment - enter any 16-digit card number
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label className="text-zinc-400 text-xs font-mono uppercase tracking-wider">Amount</Label>
            <div className="grid grid-cols-4 gap-2">
              {["10", "25", "50", "100"].map((val) => (
                <Button
                  key={val}
                  type="button"
                  variant={amount === val ? "default" : "outline"}
                  onClick={() => setAmount(val)}
                  className={`rounded-none font-mono ${
                    amount === val
                      ? "bg-[#00FF94] text-black"
                      : "border-zinc-700 text-zinc-400 hover:border-[#00FF94] hover:text-[#00FF94]"
                  }`}
                >
                  ${val}
                </Button>
              ))}
            </div>
            <Input
              data-testid="deposit-amount"
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="bg-black/50 border-zinc-800 text-white focus:border-[#00FF94] rounded-none font-mono mt-2"
              min="1"
              max="10000"
              required
            />
          </div>

          <div className="space-y-2">
            <Label className="text-zinc-400 text-xs font-mono uppercase tracking-wider">Card Number</Label>
            <Input
              data-testid="deposit-card"
              value={cardNumber}
              onChange={(e) => setCardNumber(e.target.value.replace(/\D/g, "").slice(0, 16))}
              className="bg-black/50 border-zinc-800 text-white focus:border-[#00FF94] rounded-none font-mono"
              placeholder="4242 4242 4242 4242"
              required
            />
            <p className="text-zinc-600 text-xs font-mono">Mock payment - use any 16-digit number</p>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="border-zinc-700 text-zinc-400 rounded-none"
            >
              Cancel
            </Button>
            <Button
              data-testid="deposit-submit"
              type="submit"
              disabled={loading || cardNumber.length !== 16}
              className="bg-[#00FF94] text-black hover:bg-[#33FFAC] rounded-none font-heading font-bold"
            >
              {loading ? "Processing..." : `Deposit $${amount}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

// Admin Users Page - Full Control
const AdminUsersPage = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState(null);
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [showEditUser, setShowEditUser] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showAdjustBalance, setShowAdjustBalance] = useState(false);

  const fetchUsers = async () => {
    try {
      const response = await api.get("/admin/users");
      setUsers(response.data);
    } catch (err) {
      toast.error("Failed to load users");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleToggleBlock = async (userId, currentBlocked) => {
    try {
      await api.put(`/admin/users/${userId}`, { is_blocked: !currentBlocked });
      toast.success(`User ${currentBlocked ? "unblocked" : "blocked"}`);
      fetchUsers();
    } catch (err) {
      toast.error("Failed to update user");
    }
  };

  const handleToggleRole = async (userId) => {
    try {
      await api.post(`/admin/users/${userId}/toggle-role`);
      toast.success("Role changed");
      fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to change role");
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm("Delete this user and all their servers? This cannot be undone!")) return;
    try {
      await api.delete(`/admin/users/${userId}`);
      toast.success("User deleted");
      fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to delete user");
    }
  };

  if (loading) return <LoadingScreen />;

  return (
    <Layout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-heading font-bold text-white">USER MANAGEMENT</h1>
            <p className="text-zinc-500 font-mono text-sm mt-1">{users.length} registered users</p>
          </div>
          <Button
            data-testid="create-user-btn"
            onClick={() => setShowCreateUser(true)}
            className="bg-[#00FF94] text-black hover:bg-[#33FFAC] font-heading font-bold uppercase tracking-widest text-sm rounded-none"
          >
            <UserPlus className="w-4 h-4 mr-2" />
            Create User
          </Button>
        </div>

        <Card className="bg-zinc-900/50 border-white/10 rounded-none">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="border-white/10 hover:bg-transparent">
                  <TableHead className="text-zinc-500 font-mono text-xs">ID</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">Email</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">Role</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">Balance</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">Status</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id} className="border-white/10 hover:bg-white/5">
                    <TableCell className="text-white font-mono text-sm">#{user.id}</TableCell>
                    <TableCell className="text-white">{user.email}</TableCell>
                    <TableCell>
                      <Badge
                        className="rounded-none text-xs font-mono uppercase cursor-pointer hover:opacity-80"
                        onClick={() => handleToggleRole(user.id)}
                        style={{
                          backgroundColor: user.role === "admin" ? "#7000FF15" : "#00CCFF15",
                          color: user.role === "admin" ? "#7000FF" : "#00CCFF",
                          borderColor: user.role === "admin" ? "#7000FF30" : "#00CCFF30"
                        }}
                      >
                        {user.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <button
                        onClick={() => { setSelectedUser(user); setShowAdjustBalance(true); }}
                        className="text-[#00FF94] font-mono hover:underline"
                      >
                        ${user.balance.toFixed(2)}
                      </button>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className="rounded-none text-xs font-mono uppercase"
                        style={{
                          backgroundColor: user.is_blocked ? "#FF005515" : "#00FF9415",
                          color: user.is_blocked ? "#FF0055" : "#00FF94",
                          borderColor: user.is_blocked ? "#FF005530" : "#00FF9430"
                        }}
                      >
                        {user.is_blocked ? "Blocked" : "Active"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          data-testid={`toggle-block-${user.id}`}
                          size="sm"
                          variant="outline"
                          onClick={() => handleToggleBlock(user.id, user.is_blocked)}
                          className={`rounded-none font-mono text-xs px-2 ${
                            user.is_blocked
                              ? "border-[#00FF94] text-[#00FF94] hover:bg-[#00FF94]/10"
                              : "border-[#FF0055] text-[#FF0055] hover:bg-[#FF0055]/10"
                          }`}
                        >
                          {user.is_blocked ? <CheckCircle className="w-3 h-3" /> : <Ban className="w-3 h-3" />}
                        </Button>
                        <Button
                          data-testid={`reset-password-${user.id}`}
                          size="sm"
                          variant="outline"
                          onClick={() => { setSelectedUser(user); setShowResetPassword(true); }}
                          className="border-[#FAFF00] text-[#FAFF00] hover:bg-[#FAFF00]/10 rounded-none font-mono text-xs px-2"
                        >
                          <Key className="w-3 h-3" />
                        </Button>
                        <Button
                          data-testid={`adjust-balance-${user.id}`}
                          size="sm"
                          variant="outline"
                          onClick={() => { setSelectedUser(user); setShowAdjustBalance(true); }}
                          className="border-[#00CCFF] text-[#00CCFF] hover:bg-[#00CCFF]/10 rounded-none font-mono text-xs px-2"
                        >
                          <DollarSign className="w-3 h-3" />
                        </Button>
                        <Button
                          data-testid={`delete-user-${user.id}`}
                          size="sm"
                          variant="outline"
                          onClick={() => handleDeleteUser(user.id)}
                          className="border-zinc-700 text-zinc-500 hover:bg-[#FF0055]/10 hover:text-[#FF0055] hover:border-[#FF0055] rounded-none font-mono text-xs px-2"
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Create User Dialog */}
        <CreateUserDialog
          open={showCreateUser}
          onClose={() => setShowCreateUser(false)}
          onCreated={() => { setShowCreateUser(false); fetchUsers(); }}
        />

        {/* Reset Password Dialog */}
        <ResetPasswordDialog
          user={selectedUser}
          open={showResetPassword}
          onClose={() => { setShowResetPassword(false); setSelectedUser(null); }}
          onSuccess={() => { setShowResetPassword(false); setSelectedUser(null); }}
        />

        {/* Adjust Balance Dialog */}
        <AdjustBalanceDialog
          user={selectedUser}
          open={showAdjustBalance}
          onClose={() => { setShowAdjustBalance(false); setSelectedUser(null); }}
          onSuccess={() => { setShowAdjustBalance(false); setSelectedUser(null); fetchUsers(); }}
        />
      </div>
    </Layout>
  );
};

// Create User Dialog
const CreateUserDialog = ({ open, onClose, onCreated }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("user");
  const [balance, setBalance] = useState("100");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post("/admin/users", {
        email,
        password,
        role,
        balance: parseFloat(balance)
      });
      toast.success("User created");
      setEmail(""); setPassword(""); setRole("user"); setBalance("100");
      onCreated();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to create user");
    }
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-zinc-900 border-white/10 rounded-none max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white font-heading flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-[#00FF94]" />
            Create New User
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label className="text-zinc-400 text-xs font-mono uppercase">Email</Label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-black/50 border-zinc-800 text-white focus:border-[#00FF94] rounded-none font-mono"
              required
            />
          </div>
          <div className="space-y-2">
            <Label className="text-zinc-400 text-xs font-mono uppercase">Password</Label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="bg-black/50 border-zinc-800 text-white focus:border-[#00FF94] rounded-none font-mono"
              minLength={6}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-zinc-400 text-xs font-mono uppercase">Role</Label>
              <Select value={role} onValueChange={setRole}>
                <SelectTrigger className="bg-black/50 border-zinc-800 text-white rounded-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-900 border-zinc-800">
                  <SelectItem value="user">User</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400 text-xs font-mono uppercase">Balance</Label>
              <Input
                type="number"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="bg-black/50 border-zinc-800 text-white focus:border-[#00FF94] rounded-none font-mono"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} className="border-zinc-700 text-zinc-400 rounded-none">
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="bg-[#00FF94] text-black hover:bg-[#33FFAC] rounded-none font-heading font-bold">
              {loading ? "Creating..." : "Create User"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

// Reset Password Dialog
const ResetPasswordDialog = ({ user, open, onClose, onSuccess }) => {
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    try {
      await api.post(`/admin/users/${user.id}/reset-password`, { new_password: newPassword });
      toast.success("Password reset successfully");
      setNewPassword("");
      onSuccess();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to reset password");
    }
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-zinc-900 border-white/10 rounded-none max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white font-heading flex items-center gap-2">
            <Key className="w-5 h-5 text-[#FAFF00]" />
            Reset Password
          </DialogTitle>
          <DialogDescription className="text-zinc-500 font-mono text-xs">
            Reset password for {user?.email}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label className="text-zinc-400 text-xs font-mono uppercase">New Password</Label>
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="bg-black/50 border-zinc-800 text-white focus:border-[#00FF94] rounded-none font-mono"
              placeholder="Enter new password"
              minLength={6}
              required
            />
          </div>
          <p className="text-zinc-600 text-xs font-mono">
            <AlertTriangle className="w-3 h-3 inline mr-1" />
            User will be logged out from all sessions
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} className="border-zinc-700 text-zinc-400 rounded-none">
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="bg-[#FAFF00] text-black hover:bg-[#FAFF00]/80 rounded-none font-heading font-bold">
              {loading ? "Resetting..." : "Reset Password"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

// Adjust Balance Dialog
const AdjustBalanceDialog = ({ user, open, onClose, onSuccess }) => {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    try {
      await api.post(`/admin/users/${user.id}/adjust-balance`, {
        amount: parseFloat(amount),
        reason
      });
      toast.success("Balance adjusted");
      setAmount(""); setReason("");
      onSuccess();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to adjust balance");
    }
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-zinc-900 border-white/10 rounded-none max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white font-heading flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-[#00CCFF]" />
            Adjust Balance
          </DialogTitle>
          <DialogDescription className="text-zinc-500 font-mono text-xs">
            {user?.email} - Current: ${user?.balance?.toFixed(2)}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label className="text-zinc-400 text-xs font-mono uppercase">Amount (+ or -)</Label>
            <Input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="bg-black/50 border-zinc-800 text-white focus:border-[#00FF94] rounded-none font-mono"
              placeholder="+100 or -50"
              step="0.01"
              required
            />
          </div>
          <div className="space-y-2">
            <Label className="text-zinc-400 text-xs font-mono uppercase">Reason</Label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="bg-black/50 border-zinc-800 text-white focus:border-[#00FF94] rounded-none font-mono min-h-[80px]"
              placeholder="Bonus, refund, correction, etc."
              required
            />
          </div>
          {amount && (
            <div className="p-3 bg-black/30 border border-white/10">
              <div className="flex justify-between text-sm">
                <span className="text-zinc-400">New Balance:</span>
                <span className={`font-mono font-bold ${(user?.balance || 0) + parseFloat(amount || 0) >= 0 ? 'text-[#00FF94]' : 'text-[#FF0055]'}`}>
                  ${Math.max(0, (user?.balance || 0) + parseFloat(amount || 0)).toFixed(2)}
                </span>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} className="border-zinc-700 text-zinc-400 rounded-none">
              Cancel
            </Button>
            <Button type="submit" disabled={loading || !amount || !reason} className="bg-[#00CCFF] text-black hover:bg-[#00CCFF]/80 rounded-none font-heading font-bold">
              {loading ? "Adjusting..." : "Adjust Balance"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

// Admin Servers Page - Full Control
const AdminServersPage = () => {
  const [servers, setServers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showConsole, setShowConsole] = useState(false);
  const [selectedServer, setSelectedServer] = useState(null);

  const fetchServers = async () => {
    try {
      const response = await api.get("/admin/servers");
      setServers(response.data);
    } catch (err) {
      toast.error("Failed to load servers");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchServers();
  }, []);

  const handleAction = async (serverId, action) => {
    try {
      await api.post(`/admin/servers/${serverId}/action`, { action });
      toast.success(`Server ${action} initiated`);
      fetchServers();
    } catch (err) {
      toast.error(err.response?.data?.detail || `Failed to ${action} server`);
    }
  };

  const handleDelete = async (serverId) => {
    if (!window.confirm("Delete this server? This cannot be undone!")) return;
    try {
      await api.delete(`/admin/servers/${serverId}`);
      toast.success("Server deleted");
      fetchServers();
    } catch (err) {
      toast.error("Failed to delete server");
    }
  };

  if (loading) return <LoadingScreen />;

  const statusColors = {
    running: "#00FF94",
    stopped: "#FF0055",
    starting: "#FAFF00",
    stopping: "#FAFF00",
    error: "#FF0055"
  };

  return (
    <Layout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-heading font-bold text-white">ALL SERVERS</h1>
            <p className="text-zinc-500 font-mono text-sm mt-1">{servers.length} total servers</p>
          </div>
          <Button
            onClick={fetchServers}
            variant="outline"
            className="border-zinc-700 text-zinc-400 hover:text-white rounded-none"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>

        <Card className="bg-zinc-900/50 border-white/10 rounded-none">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="border-white/10 hover:bg-transparent">
                  <TableHead className="text-zinc-500 font-mono text-xs">ID</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">Name</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">Owner</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">Game</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">Port</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">RAM</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">Cost/day</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">Status</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {servers.map((server) => (
                  <TableRow key={server.id} className="border-white/10 hover:bg-white/5">
                    <TableCell className="text-white font-mono text-sm">#{server.id}</TableCell>
                    <TableCell className="text-white font-medium">{server.name}</TableCell>
                    <TableCell className="text-zinc-400 font-mono text-sm">#{server.user_id}</TableCell>
                    <TableCell>
                      <Badge className="rounded-none text-xs font-mono uppercase bg-zinc-800 text-zinc-400 border-zinc-700">
                        {server.game_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-white font-mono">{server.port}</TableCell>
                    <TableCell className="text-white font-mono">{server.ram_limit}MB</TableCell>
                    <TableCell className="text-[#00FF94] font-mono">${server.price_per_day}</TableCell>
                    <TableCell>
                      <Badge
                        className="rounded-none text-xs font-mono uppercase"
                        style={{
                          backgroundColor: `${statusColors[server.status]}15`,
                          color: statusColors[server.status],
                          borderColor: `${statusColors[server.status]}30`
                        }}
                      >
                        {server.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {server.status === "running" ? (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleAction(server.id, "stop")}
                              className="border-[#FF0055] text-[#FF0055] hover:bg-[#FF0055]/10 rounded-none font-mono text-xs px-2"
                            >
                              <Square className="w-3 h-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleAction(server.id, "restart")}
                              className="border-zinc-600 text-zinc-400 hover:bg-white/5 rounded-none font-mono text-xs px-2"
                            >
                              <RotateCcw className="w-3 h-3" />
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => handleAction(server.id, "start")}
                            className="bg-[#00FF94] text-black hover:bg-[#33FFAC] rounded-none font-mono text-xs px-2"
                            disabled={server.status === "starting" || server.status === "stopping"}
                          >
                            <Play className="w-3 h-3" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => { setSelectedServer(server); setShowConsole(true); }}
                          className="border-[#00CCFF] text-[#00CCFF] hover:bg-[#00CCFF]/10 rounded-none font-mono text-xs px-2"
                        >
                          <Terminal className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDelete(server.id)}
                          className="border-zinc-700 text-zinc-500 hover:bg-[#FF0055]/10 hover:text-[#FF0055] hover:border-[#FF0055] rounded-none font-mono text-xs px-2"
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {selectedServer && (
          <ServerConsoleDialog
            server={selectedServer}
            open={showConsole}
            onClose={() => { setShowConsole(false); setSelectedServer(null); }}
          />
        )}
      </div>
    </Layout>
  );
};

// Admin Invoices Page
const AdminInvoicesPage = () => {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [invoicesRes, statsRes] = await Promise.all([
          api.get("/admin/invoices"),
          api.get("/admin/stats")
        ]);
        setInvoices(invoicesRes.data);
        setStats(statsRes.data);
      } catch (err) {
        toast.error("Failed to load data");
      }
      setLoading(false);
    };
    fetchData();
  }, []);

  if (loading) return <LoadingScreen />;

  return (
    <Layout>
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-3xl font-heading font-bold text-white">FINANCIAL OVERVIEW</h1>
          <p className="text-zinc-500 font-mono text-sm mt-1">Revenue and transaction management</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <StatCard icon={Users} label="Total Users" value={stats?.total_users || 0} color="#00CCFF" />
          <StatCard icon={Server} label="Total Servers" value={stats?.total_servers || 0} color="#7000FF" />
          <StatCard icon={DollarSign} label="Total Revenue" value={`$${stats?.total_revenue?.toFixed(2) || '0.00'}`} color="#00FF94" />
          <StatCard icon={Activity} label="Active Users" value={stats?.active_users || 0} color="#FAFF00" />
        </div>

        {/* Invoices */}
        <Card className="bg-zinc-900/50 border-white/10 rounded-none">
          <CardHeader>
            <CardTitle className="text-white font-heading">All Transactions</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="border-white/10 hover:bg-transparent">
                  <TableHead className="text-zinc-500 font-mono text-xs">ID</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">User</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">Type</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">Amount</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">Description</TableHead>
                  <TableHead className="text-zinc-500 font-mono text-xs">Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((invoice) => (
                  <TableRow key={invoice.id} className="border-white/10 hover:bg-white/5">
                    <TableCell className="text-white font-mono text-sm">#{invoice.id}</TableCell>
                    <TableCell className="text-zinc-400 font-mono text-sm">User #{invoice.user_id}</TableCell>
                    <TableCell>
                      <Badge
                        className="rounded-none text-xs font-mono uppercase"
                        style={{
                          backgroundColor: invoice.type === "deposit" ? "#00FF9415" : "#FF005515",
                          color: invoice.type === "deposit" ? "#00FF94" : "#FF0055",
                          borderColor: invoice.type === "deposit" ? "#00FF9430" : "#FF005530"
                        }}
                      >
                        {invoice.type}
                      </Badge>
                    </TableCell>
                    <TableCell className={`font-mono font-bold ${invoice.type === "deposit" ? "text-[#00FF94]" : "text-[#FF0055]"}`}>
                      {invoice.type === "deposit" ? "+" : "-"}${invoice.amount.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-zinc-400 text-sm">{invoice.description || "-"}</TableCell>
                    <TableCell className="text-zinc-500 font-mono text-xs">
                      {new Date(invoice.created_at).toLocaleDateString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

// Main App
function App() {
  return (
    <AuthProvider>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: "#18181B",
            border: "1px solid rgba(255,255,255,0.1)",
            color: "#fff"
          }
        }}
      />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/servers"
            element={
              <ProtectedRoute>
                <ServersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/billing"
            element={
              <ProtectedRoute>
                <BillingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute adminOnly>
                <AdminUsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/servers"
            element={
              <ProtectedRoute adminOnly>
                <AdminServersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/invoices"
            element={
              <ProtectedRoute adminOnly>
                <AdminInvoicesPage />
              </ProtectedRoute>
            }
          />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
