import React, { useState, useEffect, useRef } from 'react';
import { 
  Zap, 
  Layers, 
  Scissors, 
  Trash2, 
  Plus, 
  Type, 
  RotateCw, 
  Lock, 
  Shield, 
  FileImage, 
  FileText,
  Moon,
  Sun,
  Menu,
  X,
  Github,
  ChevronRight,
  ChevronDown,
  ArrowLeft,
  Stamp,
  User as UserIcon,
  LogOut,
  ScanText,
  PenTool,
  Server,
  Loader2,
  LayoutDashboard
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './utils/utils';
import { CompressionTool } from './components/CompressionTool';
import { MergeTool } from './components/MergeTool';
import { SplitTool } from './components/SplitTool';
import { RemovePagesTool } from './components/RemovePagesTool';
import { RotateTool } from './components/RotateTool';
import { ConvertTool } from './components/ConvertTool';
import { SecurityTool } from './components/SecurityTool';
import { WatermarkTool } from './components/WatermarkTool';
import { PdfToJpgTool } from './components/PdfToJpgTool';
import { AdminPanel } from './components/AdminPanel';
import { PDFEditor } from './components/PDFEditor';
import { FileUpload } from './components/FileUpload';
import { ToolInstructions } from './components/ToolInstructions';
import { FAQSection } from './components/FAQSection';
import { AuthModal } from './components/AuthModal';
import { ResetPasswordModal } from './components/ResetPasswordModal';
import { UserProfile } from './components/UserProfile';
import { NotFound } from './components/NotFound';
import { useAuth } from './context/AuthContext';
import { trackPageView, trackPageDuration } from './utils/analytics';

type ToolType = 'home' | 'compress' | 'merge' | 'split' | 'remove' | 'edit' | 'rotate' | 'convert' | 'pdf-to-jpg' | 'security' | 'watermark' | 'account' | 'admin' | 'admin-users' | 'admin-analytics' | 'not-found';

const getToolFromPath = (pathname: string): ToolType => {
  const clean = pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (!clean || clean === 'home') return 'home';
  if (clean === 'admin' || clean === 'admin/dashboard') return 'admin';
  if (clean === 'admin/users' || clean === 'admin-users') return 'admin-users';
  if (clean === 'admin/analytics' || clean === 'admin-analytics') return 'admin-analytics';

  const validTools: Record<string, ToolType> = {
    'compress': 'compress',
    'merge': 'merge',
    'split': 'split',
    'remove': 'remove',
    'edit': 'edit',
    'rotate': 'rotate',
    'convert': 'convert',
    'pdf-to-jpg': 'pdf-to-jpg',
    'pdftojpg': 'pdf-to-jpg',
    'security': 'security',
    'watermark': 'watermark',
    'account': 'account',
  };

  if (validTools[clean]) {
    return validTools[clean];
  }
  return 'not-found';
};

const getPathFromTool = (toolId: ToolType): string => {
  switch (toolId) {
    case 'home': return '/';
    case 'admin': return '/admin';
    case 'admin-users': return '/admin/users';
    case 'admin-analytics': return '/admin/analytics';
    case 'pdf-to-jpg': return '/pdf-to-jpg';
    default: return `/${toolId}`;
  }
};

const isPublicTool = (toolId: ToolType): boolean => {
  return (
    toolId === 'home' ||
    toolId === 'account' ||
    toolId === 'not-found' ||
    toolId === 'admin' ||
    toolId === 'admin-users' ||
    toolId === 'admin-analytics'
  );
};

const TOOL_TITLES: Record<ToolType, string> = {
  home: 'PDF Craft - All-in-One PDF Toolkit',
  compress: 'Compress PDF | PDF Craft',
  merge: 'Merge PDF | PDF Craft',
  split: 'Split PDF | PDF Craft',
  remove: 'Remove Pages | PDF Craft',
  edit: 'Edit PDF | PDF Craft',
  rotate: 'Rotate PDF | PDF Craft',
  convert: 'JPG to PDF | PDF Craft',
  'pdf-to-jpg': 'PDF to JPG | PDF Craft',
  security: 'PDF Security | PDF Craft',
  watermark: 'Watermark PDF | PDF Craft',
  account: 'My Account | PDF Craft',
  admin: 'Admin Dashboard | PDF Craft',
  'admin-users': 'Admin Users | PDF Craft',
  'admin-analytics': 'Admin Analytics | PDF Craft',
  'not-found': 'Page Not Found | PDF Craft',
};

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return window.location.pathname;
    }
    return '/';
  });

  const [activeTool, setActiveTool] = useState<ToolType>(() => {
    if (typeof window !== 'undefined') {
      return getToolFromPath(window.location.pathname);
    }
    return 'home';
  });
  // Default strictly to light theme; allow persistence only if user explicitly toggled 'dark'
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('pdfcraft_theme');
        if (saved === 'dark') return true;
        if (saved === 'light') return false;
      } catch (e) {}
    }
    return false;
  });

  // Keep <html> element classes, colorScheme, and localStorage in sync
  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (isDarkMode) {
        document.documentElement.classList.add('dark');
        document.documentElement.style.colorScheme = 'dark';
        try {
          localStorage.setItem('pdfcraft_theme', 'dark');
        } catch (e) {}
      } else {
        document.documentElement.classList.remove('dark');
        document.documentElement.style.colorScheme = 'light';
        try {
          localStorage.setItem('pdfcraft_theme', 'light');
        } catch (e) {}
      }
    }
  }, [isDarkMode]);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [editorFile, setEditorFile] = useState<File | null>(null);
  const { user, loading: authLoading, logout, openAuthModal } = useAuth();
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const [pendingTool, setPendingTool] = useState<ToolType | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const prevUserRef = useRef(user);

  const navigateTo = (toolId: ToolType, customPath?: string) => {
    const targetPath = customPath || getPathFromTool(toolId);
    setActiveTool(toolId);
    setCurrentPath(targetPath);
    if (toolId !== 'edit') setEditorFile(null);
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Update page title when active route changes
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = TOOL_TITLES[activeTool] || 'PDF Craft';
    }
  }, [activeTool]);

  // Track real page views and route duration in SQLite (excludes /admin*)
  const activeViewRef = useRef<{ id: string | null; startedAt: number; path: string }>({
    id: null,
    startedAt: Date.now(),
    path: '',
  });
  useEffect(() => {
    let cancelled = false;
    const pathToTrack = getPathFromTool(activeTool);

    // Flush duration for previous view before starting next
    if (activeViewRef.current.id) {
      trackPageDuration(activeViewRef.current.id, Date.now() - activeViewRef.current.startedAt);
      activeViewRef.current.id = null;
    }

    if (activeTool === 'not-found' || pathToTrack === '/admin' || pathToTrack.startsWith('/admin/')) {
      return;
    }

    const startedAt = Date.now();
    activeViewRef.current = { id: null, startedAt, path: pathToTrack };

    trackPageView(pathToTrack).then((viewId) => {
      if (!cancelled && viewId) {
        activeViewRef.current = { id: viewId, startedAt, path: pathToTrack };
      }
    });

    const flushBeacon = () => {
      if (activeViewRef.current.id) {
        trackPageDuration(activeViewRef.current.id, Date.now() - activeViewRef.current.startedAt, true);
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushBeacon();
      }
    };

    window.addEventListener('beforeunload', flushBeacon);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      window.removeEventListener('beforeunload', flushBeacon);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (activeViewRef.current.id) {
        trackPageDuration(activeViewRef.current.id, Date.now() - activeViewRef.current.startedAt);
        activeViewRef.current.id = null;
      }
    };
  }, [activeTool]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Sync browser back/forward buttons with active tool
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      setCurrentPath(path);
      setActiveTool(getToolFromPath(path));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // When user signs in, if they attempted to open a tool, automatically navigate to it
  useEffect(() => {
    if (user && pendingTool) {
      navigateTo(pendingTool);
      setPendingTool(null);
    }
  }, [user, pendingTool]);

  // Only redirect to home when a previously signed-in user signs out while on a protected tool route.
  // Never redirect on initial page load or for /admin, /admin/*, /account, or 404 routes.
  useEffect(() => {
    if (authLoading) return;
    const wasLoggedIn = Boolean(prevUserRef.current);
    prevUserRef.current = user;
    if (wasLoggedIn && !user && !isPublicTool(activeTool)) {
      navigateTo('home');
    }
  }, [user, authLoading, activeTool]);

  const tools = [
    { id: 'compress', name: 'Compress PDF', icon: <Zap className="w-6 h-6" />, description: 'Reduce file size while keeping high quality.', color: 'bg-red-600' },
    { id: 'merge', name: 'Merge PDF', icon: <Layers className="w-6 h-6" />, description: 'Combine multiple PDFs into one document.', color: 'bg-red-600' },
    { id: 'split', name: 'Split PDF', icon: <Scissors className="w-6 h-6" />, description: 'Extract pages or split into multiple files.', color: 'bg-red-600' },
    { id: 'remove', name: 'Remove Pages', icon: <Trash2 className="w-6 h-6" />, description: 'Delete unwanted pages from your PDF.', color: 'bg-red-600' },
    { id: 'edit', name: 'Edit PDF', icon: <Type className="w-6 h-6" />, description: 'Directly edit existing text, add or remove words, and modify pages.', color: 'bg-red-600' },
    { id: 'rotate', name: 'Rotate PDF', icon: <RotateCw className="w-6 h-6" />, description: 'Rotate pages to the correct orientation.', color: 'bg-red-600' },
    { id: 'convert', name: 'JPG to PDF', icon: <FileImage className="w-6 h-6" />, description: 'Convert images to a single PDF document.', color: 'bg-red-600' },
    { id: 'pdf-to-jpg', name: 'PDF to JPG', icon: <FileImage className="w-6 h-6" />, description: 'Extract pages from PDF and save as high-quality JPG images.', color: 'bg-red-600' },
    { id: 'watermark', name: 'Watermark', icon: <Stamp className="w-6 h-6" />, description: 'Add text watermarks to your PDF pages.', color: 'bg-red-600' },
    { id: 'security', name: 'Security', icon: <Lock className="w-6 h-6" />, description: 'Protect with password or unlock your PDF.', color: 'bg-red-600' },
  ];

  const handleSelectTool = (toolId: ToolType) => {
    if (toolId === 'home') {
      navigateTo('home', '/');
      return;
    }
    if (toolId === 'not-found') {
      setActiveTool('not-found');
      return;
    }
    if (toolId === 'account') {
      if (!user) {
        setPendingTool('account');
        openAuthModal('login', 'Please sign in to view your account profile.');
        return;
      }
      navigateTo('account', '/account');
      return;
    }
    if (toolId === 'admin' || toolId === 'admin-users' || toolId === 'admin-analytics') {
      navigateTo(toolId);
      return;
    }

    // Strict requirement: Users must login to use any tool
    if (!user) {
      setPendingTool(toolId);
      const toolObj = tools.find(t => t.id === toolId);
      openAuthModal('login', `Please sign in or create an account to use ${toolObj?.name || 'this tool'}.`);
      return;
    }
    navigateTo(toolId);
  };

  const renderTool = () => {
    // Wait for session check before showing Login Required on protected tool routes
    if (authLoading && !isPublicTool(activeTool)) {
      return (
        <div className="max-w-md mx-auto py-16 px-8 text-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin text-red-600 mx-auto" />
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">Loading workspace...</p>
        </div>
      );
    }

    // If not logged in and trying to access any protected tool (exclude home, account, not-found, and admin routes)
    if (!user && !isPublicTool(activeTool)) {
      const currentToolObj = tools.find(t => t.id === activeTool);
      return (
        <div className="max-w-md mx-auto py-12 px-8 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl shadow-xl text-center space-y-6">
          <div className="w-16 h-16 mx-auto bg-red-50 dark:bg-red-950/40 text-red-600 rounded-2xl flex items-center justify-center shadow-lg shadow-red-600/10">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-400 uppercase tracking-wider">
              Login Required
            </span>
            <h2 className="text-2xl font-black tracking-tight text-zinc-900 dark:text-zinc-100">
              Sign In to Use {currentToolObj?.name || 'PDF Tools'}
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              You must be logged in to process, merge, compress, or edit documents with PDF Craft.
            </p>
          </div>
          <div className="space-y-3 pt-2">
            <button
              onClick={() => openAuthModal('login', `Sign in to access ${currentToolObj?.name || 'this tool'}.`)}
              className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-bold text-sm rounded-xl shadow-md shadow-red-600/20 transition-all cursor-pointer"
            >
              Sign In to Continue
            </button>
            <button
              onClick={() => openAuthModal('register', `Create a free account to access ${currentToolObj?.name || 'this tool'}.`)}
              className="w-full py-2.5 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 font-bold text-sm rounded-xl transition-all cursor-pointer"
            >
              Create Free Account
            </button>
            <div>
              <button
                onClick={() => handleSelectTool('home')}
                className="inline-block text-xs font-bold text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 pt-2 cursor-pointer"
              >
                ← Back to All Tools
              </button>
            </div>
          </div>
        </div>
      );
    }

    switch (activeTool) {
      case 'compress': return <CompressionTool />;
      case 'merge': return <MergeTool />;
      case 'split': return <SplitTool />;
      case 'remove': return <RemovePagesTool />;
      case 'rotate': return <RotateTool />;
      case 'convert': return <ConvertTool />;
      case 'pdf-to-jpg': return <PdfToJpgTool />;
      case 'security': return <SecurityTool />;
      case 'watermark': return <WatermarkTool />;
      case 'admin':
      case 'admin-users':
      case 'admin-analytics':
        return (
          <AdminPanel
            currentSubPath={currentPath}
            onNavigateSubPath={(subPath) => {
              navigateTo(getToolFromPath(subPath), subPath);
            }}
          />
        );
      case 'not-found':
        return (
          <NotFound
            onNavigateHome={() => handleSelectTool('home')}
            onSelectTool={(id) => handleSelectTool(id as ToolType)}
            requestedPath={currentPath}
          />
        );
      case 'edit': 
        return editorFile ? (
          <PDFEditor file={editorFile} onBack={() => setEditorFile(null)} />
        ) : (
          <div className="max-w-4xl mx-auto space-y-8">
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-bold tracking-tight">Edit PDF</h2>
              <p className="text-zinc-500">Upload a PDF to automatically scan with OCR and directly edit or add text.</p>
            </div>
            
            <div className="max-w-3xl mx-auto space-y-6">
              <FileUpload onFilesSelected={(files) => setEditorFile(files[0])} multiple={false} />

              <ToolInstructions
                title="How to Edit PDF Content"
                features={[
                  { icon: <ScanText className="w-5 h-5" />, title: 'Smart OCR Detection', description: 'Automatically scans font geometry and locates editable paragraphs' },
                  { icon: <Type className="w-5 h-5" />, title: 'Direct Text Editing', description: 'Modify existing text, alter typographic styling, or add new text blocks' },
                  { icon: <PenTool className="w-5 h-5" />, title: 'Annotations & Drawings', description: 'Highlight text, draw vector signatures, and stamp markup directly' },
                ]}
                steps={[
                  { title: 'Upload PDF Document', description: 'Upload any PDF to parse text layers and layout coordinates.' },
                  { title: 'Click to Edit Text', description: 'Select detected text to change words, or use drawing tools on any page.' },
                  { title: 'Export Modified PDF', description: 'Save and download your newly modified PDF with high-resolution output.' },
                ]}
              />
            </div>
          </div>
        );
      case 'account':
        return <UserProfile onBack={() => navigateTo('home')} />;
      default: return null;
    }
  };

  return (
    <div className={cn("min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors font-sans", isDarkMode && "dark")}>
      {/* Navigation */}
      <nav className="sticky top-0 z-50 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigateTo('home')}>
              <div className="bg-red-600 p-1.5 rounded-lg shadow-lg shadow-red-600/20">
                <FileText className="w-6 h-6 text-white" />
              </div>
              <span className="text-xl font-black tracking-tighter uppercase">PDF Craft</span>
            </div>

            <div className="hidden md:flex items-center gap-6">
              {[
                { id: 'merge', name: 'MERGE PDF' },
                { id: 'split', name: 'SPLIT PDF' },
                { id: 'compress', name: 'COMPRESS PDF' },
                { id: 'edit', name: 'EDIT PDF' },
                { id: 'home', name: 'ALL PDF TOOLS' }
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleSelectTool(item.id as ToolType)}
                  className={cn(
                    "text-xs font-black tracking-wider uppercase transition-colors py-1",
                    activeTool === item.id 
                      ? "text-red-600 dark:text-red-400 border-b-2 border-red-600 dark:border-red-400" 
                      : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                  )}
                >
                  {item.name}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <button
                id="theme-toggle-btn"
                onClick={() => setIsDarkMode(prev => !prev)}
                title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
                aria-label={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
                className="p-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-full transition-colors text-zinc-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer flex items-center justify-center"
              >
                {isDarkMode ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
              </button>
              {user ? (
                <div className="relative" ref={dropdownRef}>
                  <button
                    id="user-menu-btn"
                    onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
                    className="flex items-center gap-2 py-1.5 pl-2 pr-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all cursor-pointer"
                  >
                    {user.avatar_url ? (
                      <img
                        src={user.avatar_url}
                        alt={user.name}
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded-lg object-cover border border-red-500/30"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-red-600 to-rose-500 text-white font-bold text-xs flex items-center justify-center shadow-xs">
                        {user.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className="hidden sm:inline-block text-xs font-bold text-zinc-800 dark:text-zinc-200 max-w-[110px] truncate">
                      {user.name}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                  </button>

                  <AnimatePresence>
                    {isUserDropdownOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 mt-2 w-56 bg-white dark:bg-zinc-900 rounded-2xl shadow-xl border border-zinc-200 dark:border-zinc-800 py-1.5 z-50 overflow-hidden"
                      >
                        <div className="px-4 py-2.5 border-b border-zinc-100 dark:border-zinc-800">
                          <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">{user.name}</p>
                          <p className="text-[11px] text-zinc-400 truncate">{user.email}</p>
                        </div>

                        <button
                          id="user-profile-menu-item"
                          onClick={() => {
                            handleSelectTool('account');
                            setIsUserDropdownOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer text-left"
                        >
                          <UserIcon className="w-4 h-4 text-zinc-400" />
                          <span>My Account</span>
                        </button>

                        <button
                          id="admin-panel-menu-item"
                          onClick={() => {
                            handleSelectTool('admin');
                            setIsUserDropdownOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer text-left"
                        >
                          <Server className="w-4 h-4 text-red-600" />
                          <span>Admin Panel</span>
                        </button>

                        <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />

                        <button
                          id="user-logout-menu-item"
                          onClick={() => {
                            logout();
                            setIsUserDropdownOpen(false);
                            if (activeTool === 'account') navigateTo('home');
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer text-left"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Sign Out</span>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    id="header-signin-btn"
                    onClick={() => openAuthModal('login')}
                    className="hidden sm:inline-block px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                  >
                    Sign In
                  </button>
                  <button
                    id="header-signup-btn"
                    onClick={() => openAuthModal('register')}
                    className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold text-xs shadow-md shadow-red-600/20 transition-all cursor-pointer"
                  >
                    Sign Up
                  </button>
                </div>
              )}
              <button 
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="md:hidden p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-full"
              >
                {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed inset-0 z-40 bg-white dark:bg-zinc-900 pt-16 md:hidden overflow-y-auto"
          >
            <div className="p-6 space-y-4">
              {/* Mobile Auth Header */}
              {user ? (
                <div className="p-4 bg-zinc-100 dark:bg-zinc-800/80 rounded-2xl space-y-3">
                  <div className="flex items-center gap-3">
                    {user.avatar_url ? (
                      <img src={user.avatar_url} alt={user.name} referrerPolicy="no-referrer" className="w-10 h-10 rounded-xl object-cover" />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-red-600 text-white font-bold flex items-center justify-center">
                        {user.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="overflow-hidden">
                      <p className="font-bold text-sm truncate">{user.name}</p>
                      <p className="text-xs text-zinc-500 truncate">{user.email}</p>
                    </div>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => {
                        handleSelectTool('account');
                        setIsMenuOpen(false);
                      }}
                      className="flex-1 py-2 text-xs font-bold bg-white dark:bg-zinc-700 text-zinc-800 dark:text-zinc-100 rounded-xl shadow-xs"
                    >
                      My Account
                    </button>
                    <button
                      onClick={() => {
                        logout();
                        setIsMenuOpen(false);
                      }}
                      className="flex-1 py-2 text-xs font-bold text-red-600 bg-red-50 dark:bg-red-950/40 rounded-xl"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      openAuthModal('login');
                      setIsMenuOpen(false);
                    }}
                    className="flex-1 py-2.5 text-xs font-bold border border-zinc-300 dark:border-zinc-700 rounded-xl"
                  >
                    Sign In
                  </button>
                  <button
                    onClick={() => {
                      openAuthModal('register');
                      setIsMenuOpen(false);
                    }}
                    className="flex-1 py-2.5 text-xs font-bold bg-red-600 text-white rounded-xl shadow-md"
                  >
                    Sign Up
                  </button>
                </div>
              )}
              {/* Appearance Toggle */}
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-zinc-100/70 dark:bg-zinc-800/70 border border-zinc-200 dark:border-zinc-700">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-white dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200 shadow-xs">
                    {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-zinc-600" />}
                  </div>
                  <div>
                    <p className="font-bold text-xs text-zinc-900 dark:text-zinc-100">Theme Appearance</p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{isDarkMode ? 'Dark Mode' : 'Light Mode'}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDarkMode(prev => !prev)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-zinc-700 border border-zinc-200 dark:border-zinc-600 text-zinc-800 dark:text-zinc-200 cursor-pointer shadow-xs hover:border-zinc-300 dark:hover:border-zinc-500"
                >
                  {isDarkMode ? 'Switch to Light' : 'Switch to Dark'}
                </button>
              </div>

              {tools.map((tool) => (
                <button
                  key={tool.id}
                  onClick={() => {
                    handleSelectTool(tool.id as ToolType);
                    setIsMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-between p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-100 dark:border-zinc-700"
                >
                  <div className="flex items-center gap-4">
                    <div className={cn("p-2 rounded-lg text-white", tool.color)}>
                      {tool.icon}
                    </div>
                    <span className="font-bold">{tool.name}</span>
                  </div>
                  {!user && (
                    <div className="flex items-center gap-1 text-xs text-zinc-400 font-medium">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Sign In</span>
                    </div>
                  )}
                </button>
              ))}
              <button
                onClick={() => {
                  handleSelectTool('admin');
                  setIsMenuOpen(false);
                }}
                className="w-full flex items-center justify-between p-4 rounded-2xl bg-red-50/70 dark:bg-red-950/30 border border-red-200/80 dark:border-red-900/50"
              >
                <div className="flex items-center gap-4">
                  <div className="p-2 rounded-lg text-white bg-zinc-900 dark:bg-zinc-700">
                    <LayoutDashboard className="w-6 h-6" />
                  </div>
                  <span className="font-bold text-zinc-900 dark:text-zinc-100">Admin Panel</span>
                </div>
                <ChevronRight className="w-4 h-4 text-red-600 dark:text-red-400" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {activeTool === 'home' ? (
          <div className="space-y-16">
            {/* Hero Section */}
            <div className="text-center space-y-6 max-w-3xl mx-auto">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400 rounded-full text-xs font-bold uppercase tracking-wider"
              >
                <Zap className="w-3.5 h-3.5" />
                Fast & Secure PDF Processing
              </motion.div>
              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="text-5xl sm:text-7xl font-black tracking-tight leading-[0.9]"
              >
                Every PDF tool you'll <span className="text-red-600 dark:text-red-500">ever need.</span>
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="text-lg text-zinc-500 dark:text-zinc-400"
              >
                PDFCraft is the ultimate toolkit for managing your documents. 
                Compress, merge, split, and edit PDFs directly in your browser.
              </motion.p>
            </div>

            {/* Tools Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {tools.map((tool, index) => (
                <motion.div
                  key={tool.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 * index }}
                  onClick={() => handleSelectTool(tool.id as ToolType)}
                  className="group relative bg-white dark:bg-zinc-900 p-8 rounded-[2rem] border border-zinc-200 dark:border-zinc-800 shadow-sm hover:shadow-2xl hover:shadow-red-500/10 transition-all cursor-pointer overflow-hidden"
                >
                  {!user && (
                    <div className="absolute top-6 right-6 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[11px] font-bold text-zinc-500 dark:text-zinc-400 group-hover:bg-red-50 group-hover:text-red-600 dark:group-hover:bg-red-950/40 dark:group-hover:text-red-400 transition-colors">
                      <Lock className="w-3 h-3" />
                      <span>Sign In</span>
                    </div>
                  )}
                  <div className={cn(
                    "w-14 h-14 rounded-2xl flex items-center justify-center text-white mb-6 transition-transform group-hover:scale-110 group-hover:rotate-3 shadow-lg shadow-red-600/20",
                    tool.color
                  )}>
                    {tool.icon}
                  </div>
                  <h3 className="text-xl font-bold mb-2 flex items-center gap-2">
                    {tool.name}
                    <ChevronRight className="w-4 h-4 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-red-600" />
                  </h3>
                  <p className="text-zinc-500 dark:text-zinc-400 text-sm leading-relaxed">
                    {tool.description}
                  </p>
                  
                  {/* Decorative background element */}
                  <div className={cn(
                    "absolute -right-4 -bottom-4 w-24 h-24 opacity-[0.03] group-hover:opacity-[0.08] transition-opacity",
                    tool.color
                  )} style={{ borderRadius: '50%' }} />
                </motion.div>
              ))}
            </div>

            {/* Features Section */}
            <div className="bg-zinc-900 dark:bg-zinc-900/90 rounded-[3rem] p-12 text-white overflow-hidden relative border border-zinc-800">
              <div className="relative z-10 grid md:grid-cols-2 gap-12 items-center">
                <div className="space-y-6">
                  <h2 className="text-4xl font-bold leading-tight">Secure, Private, and <br />Blazing Fast.</h2>
                  <p className="text-zinc-400">
                    Your files never leave your browser. All processing happens locally, 
                    ensuring your data stays private and secure. No uploads to servers, 
                    no waiting in queues.
                  </p>
                  <div className="flex flex-wrap gap-4">
                    <div className="flex items-center gap-2 bg-white/10 px-4 py-2 rounded-full text-sm">
                      <Lock className="w-4 h-4 text-red-400" />
                      100% Private
                    </div>
                    <div className="flex items-center gap-2 bg-white/10 px-4 py-2 rounded-full text-sm">
                      <Zap className="w-4 h-4 text-red-400" />
                      Instant Processing
                    </div>
                    <div className="flex items-center gap-2 bg-white/10 px-4 py-2 rounded-full text-sm">
                      <Shield className="w-4 h-4 text-red-400" />
                      Secure Member Access
                    </div>
                  </div>
                </div>
                <div className="relative">
                  <div className="bg-red-600/20 w-full aspect-square rounded-full blur-3xl absolute -top-12 -right-12" />
                  <div className="bg-white/5 backdrop-blur-sm border border-white/10 p-8 rounded-3xl relative">
                    <div className="space-y-4">
                      <div className="h-4 w-3/4 bg-white/10 rounded-full animate-pulse" />
                      <div className="h-4 w-1/2 bg-white/10 rounded-full animate-pulse" />
                      <div className="grid grid-cols-2 gap-4 pt-4">
                        <div className="h-24 bg-white/5 rounded-2xl" />
                        <div className="h-24 bg-white/5 rounded-2xl" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Frequently Asked Questions */}
            <FAQSection />
          </div>
        ) : (
          <div className="space-y-8">
            {activeTool !== 'not-found' && (
              <button
                onClick={() => {
                  handleSelectTool('home');
                }}
                className="inline-flex items-center gap-2 text-sm font-bold text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Tools
              </button>
            )}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              {renderTool()}
            </motion.div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800 py-12 bg-white dark:bg-zinc-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-8">
            <div className="flex items-center gap-2">
              <FileText className="w-6 h-6 text-red-600" />
              <span className="text-xl font-black tracking-tighter uppercase">PDF Craft</span>
            </div>
            <div className="flex gap-8 text-sm font-medium text-zinc-500">
              <a href="#" className="hover:text-zinc-900 dark:hover:text-zinc-100">Terms</a>
              <a href="#" className="hover:text-zinc-900 dark:hover:text-zinc-100">Privacy</a>
              <a href="#" className="hover:text-zinc-900 dark:hover:text-zinc-100">Contact</a>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <a
                id="footer-admin-panel-btn"
                href="/admin"
                onClick={(e) => {
                  e.preventDefault();
                  handleSelectTool('admin');
                }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-zinc-900 hover:bg-red-600 dark:bg-zinc-800 dark:hover:bg-red-600 text-white text-xs font-bold rounded-xl transition-colors shadow-sm cursor-pointer"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Go to Panel</span>
              </a>
              <a href="#" className="p-2 bg-zinc-100 dark:bg-zinc-800 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors">
                <Github className="w-5 h-5" />
              </a>
            </div>
          </div>
          <div className="mt-8 text-center text-xs text-zinc-400">
            © 2026 PDFCraft. All rights reserved. Designed & Developed by{' '}
            <a 
              href="https://saniulislam.com" 
              target="_blank" 
              rel="noopener noreferrer"
              className="font-bold text-zinc-700 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 transition-colors"
            >
              Saniul Islam
            </a>
          </div>
        </div>
      </footer>
      {/* Modals */}
      <AuthModal />
      <ResetPasswordModal />
    </div>
  );
}
