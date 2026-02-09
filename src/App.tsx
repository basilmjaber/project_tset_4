import { useState, useEffect } from 'react';
import imgLoginScreen from "figma:asset/f32fe4174e1388150f662137c9e22e662da20c29.png";
import imgTechnician from "figma:asset/cca11c749268f5dc558d8047385b6793eab98761.png";
import imgScanner from "figma:asset/6070b8e9013d51f52470e48b9fe412320f9f6ef3.png";
import { CSVUploader } from './components/CSVUploader';
import { QRScanner } from './components/QRScanner';
import { QRGenerator } from './components/QRGenerator';
import { projectId, publicAnonKey } from './utils/supabase/info';

// Fake credentials
const FAKE_USERS = {
  user: { password: 'user123', role: 'user' as const, name: 'Utilisateur' },
  admin: { password: 'admin123', role: 'admin' as const, name: 'Administrateur' },
};

type UserRole = 'user' | 'admin';

interface User {
  username: string;
  role: UserRole;
  name: string;
}

interface Equipment {
  nom: string;
  modele: string;
  client: string;
  agence: string;
  statut: string;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  // User dashboard search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Equipment | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [showNotFound, setShowNotFound] = useState(false);
  const [showCameraPermission, setShowCameraPermission] = useState(false);
  const [showQRScanner, setShowQRScanner] = useState(false);

  // Admin state
  const [showUploader, setShowUploader] = useState(false);
  const [adminPage, setAdminPage] = useState<'upload' | 'qr'>('upload');

  // Load user from localStorage on mount
  useEffect(() => {
    const savedUser = localStorage.getItem('technicfile_user');
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (error) {
        console.error('Error loading user from localStorage:', error);
        localStorage.removeItem('technicfile_user');
      }
    }
  }, []);

  const handleLogin = async () => {
    setError('');
    setIsLoading(true);

    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 300));

    const userCredentials = FAKE_USERS[username as keyof typeof FAKE_USERS];
    
    if (userCredentials && userCredentials.password === password) {
      setUser({
        username,
        role: userCredentials.role,
        name: userCredentials.name,
      });
      localStorage.setItem('technicfile_user', JSON.stringify({
        username,
        role: userCredentials.role,
        name: userCredentials.name,
      }));
    }
    
    setIsLoading(false);
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleLogin();
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSearch();
  };

  const handleLogout = () => {
    setUser(null);
    setUsername('');
    setPassword('');
    setError('');
    setSearchQuery('');
    setSearchResults(null);
    localStorage.removeItem('technicfile_user');
  };
  
  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      return;
    }

    setIsSearching(true);
    setSearchResults(null);
    setShowNotFound(false);

    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-c3210e8f/equipment/search?q=${encodeURIComponent(searchQuery.trim())}`,
        {
          headers: {
            'Authorization': `Bearer ${publicAnonKey}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error('Erreur de recherche');
      }

      const data = await response.json();

      if (data.found && data.equipment) {
        setSearchResults({
          nom: data.equipment.nom || '',
          modele: data.equipment.modele || '',
          client: data.equipment.client || '',
          agence: data.equipment.agence || '',
          statut: data.equipment.statut || '',
        });
      } else {
        setShowNotFound(true);
      }
    } catch (err) {
      console.error('Search error:', err);
      setShowNotFound(true);
    } finally {
      setIsSearching(false);
    }
  };

  const handleScannerClick = async () => {
    // Open QR Scanner directly (mobile only)
    setShowQRScanner(true);
  };

  const handleCameraPermissionConfirm = async () => {
    setShowCameraPermission(false);
  };

  const handleCameraPermissionCancel = () => {
    setShowCameraPermission(false);
  };

  const handleQRScannerClick = () => {
    setShowQRScanner(true);
  };

  const handleQRScannerClose = () => {
    setShowQRScanner(false);
  };

  const handleQRScan = (serialNumber: string) => {
    // When QR is scanned, set it as search query and search
    setSearchQuery(serialNumber);
    setShowQRScanner(false);
    
    // Automatically search
    setTimeout(() => {
      handleSearch();
    }, 100);
  };

  // Login Page
  if (!user) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-purple-600 via-purple-700 to-pink-600">
        <div className="bg-white/95 rounded-3xl shadow-2xl p-12 max-w-md w-full mx-4">
          {/* Logo */}
          <div className="flex justify-center mb-8">
            <img 
              src={imgLoginScreen} 
              alt="Technicfile Logo" 
              className="h-48 object-contain"
            />
          </div>

          {/* Login Form */}
          <form onSubmit={handleLoginSubmit} className="space-y-5">
            {/* Username Field */}
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition"
                placeholder="Identifiant"
                disabled={isLoading}
              />
            </div>

            {/* Password Field */}
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition"
                placeholder="Mot de passe"
                disabled={isLoading}
              />
            </div>

            {/* Login Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full text-white font-semibold py-4 px-6 rounded-full shadow-lg transition-all duration-200 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
              style={{ backgroundColor: '#232c63' }}
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                  Connexion...
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  S'identifier
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                  </svg>
                </span>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // User Dashboard
  if (user.role === 'user') {
    return (
      <div className="min-h-screen w-full bg-gradient-to-br from-purple-50 to-pink-50">
        {/* Header */}
        <header className="bg-white shadow-sm border-b">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
            <div className="flex items-center gap-3">
              <img src={imgLoginScreen} alt="Logo" className="h-12" />
              <div>
                <h1 className="text-xl font-bold text-gray-900">Interface Utilisateur</h1>
                <p className="text-sm text-gray-500">Bienvenue, {user.name}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition"
            >
              Déconnexion
            </button>
          </div>
        </header>

        {/* Technician Illustration */}
        <div className="flex justify-center py-8">
          <img 
            src={imgTechnician} 
            alt="Technician" 
            className="h-56 object-contain"
          />
        </div>

        {/* Main Content */}
        <main className="max-w-4xl mx-auto px-4 py-12">
          <div className="bg-white rounded-2xl shadow-lg p-8">
            <div className="mb-6">
              <h3 className="text-sm font-light text-gray-600 mb-1">RECHERCHE DE</h3>
              <h2 className="text-3xl font-light text-gray-800">
                Matériel / Équipement
              </h2>
            </div>

            {/* Search Options */}
            <form onSubmit={handleSearchSubmit} className="space-y-6">
              {/* Manual Entry */}
              <div>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Veuillez saisir le numéro de série..."
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent font-light"
                />
              </div>

              {/* Barcode Scanner - Only visible on mobile devices */}
              <div 
                onClick={handleScannerClick}
                className="relative w-full px-4 py-3 border border-gray-300 rounded-lg cursor-pointer hover:border-purple-400 transition font-light flex items-center gap-3 md:hidden"
              >
                <svg className="w-6 h-6 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                </svg>
                <span className="text-gray-700">Scanner le code barres</span>
              </div>

              {/* Search Button */}
              <button
                type="submit"
                className="w-full text-white font-semibold py-4 rounded-lg flex items-center justify-center gap-2"
                style={{ backgroundColor: '#232c63' }}
              >
                Rechercher
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </button>
            </form>

            {/* Search Results */}
            {isSearching && (
              <div className="mt-8 flex justify-center">
                <div className="flex items-center gap-3 p-6 bg-blue-50 rounded-lg">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                  <span className="text-blue-900 font-medium text-lg">Recherche en cours...</span>
                </div>
              </div>
            )}

            {showNotFound && !searchResults && (
              <div className="mt-8 flex justify-center">
                <div className="text-pink-600 text-3xl font-bold">
                  Référence non trouvée
                </div>
              </div>
            )}

            {searchResults && (
              <div className="mt-8 space-y-6">
                {/* Results Table */}
                <div className="overflow-hidden border-2 border-purple-300 rounded-lg">
                  {/* Table Header */}
                  <div className="grid grid-cols-3 bg-gradient-to-r from-purple-500 to-pink-500">
                    <div className="px-6 py-4 text-left text-lg font-bold text-white border-r-2 border-white">
                      Machine
                    </div>
                    <div className="px-6 py-4 text-left text-lg font-bold text-white border-r-2 border-white">
                      Client
                    </div>
                    <div className="px-6 py-4 text-left text-lg font-bold text-white">
                      Agence
                    </div>
                  </div>
                  
                  {/* Table Body */}
                  <div className="grid grid-cols-3 bg-gray-200">
                    <div className="px-6 py-4 text-left text-base font-semibold text-gray-900 border-r-2 border-white">
                      {searchResults.modele || searchResults.nom}
                    </div>
                    <div className="px-6 py-4 text-left text-base font-semibold text-gray-900 border-r-2 border-white">
                      {searchResults.client}
                    </div>
                    <div className="px-6 py-4 text-left text-base font-semibold text-gray-900">
                      {searchResults.agence}
                    </div>
                  </div>
                </div>

                {/* Status Label */}
                <div className="flex justify-center">
                  {(searchResults.statut.toLowerCase().includes('garantie') || 
                    searchResults.statut.toLowerCase().includes('warranty')) && (
                    <div className="flex items-center gap-3 bg-green-600 text-white px-12 py-5 rounded-full shadow-lg">
                      <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                      <span className="text-2xl font-bold">Garantie</span>
                    </div>
                  )}
                  
                  {searchResults.statut.toLowerCase().includes('maintenance') && (
                    <div className="flex items-center gap-3 bg-green-600 text-white px-12 py-5 rounded-full shadow-lg">
                      <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                      <span className="text-2xl font-bold">Maintenance</span>
                    </div>
                  )}
                  
                  {(searchResults.statut.toLowerCase().includes('hors') || 
                    searchResults.statut.toLowerCase().includes('contrat') ||
                    searchResults.statut.toLowerCase().includes('out')) && (
                    <div className="bg-red-600 text-white px-12 py-5 rounded-full shadow-lg border-4 border-black">
                      <span className="text-2xl font-bold">Hors contrat</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </main>

        {/* QR Scanner Modal */}
        {showQRScanner && (
          <QRScanner onScan={handleQRScan} onClose={handleQRScannerClose} />
        )}

        {/* Camera Permission Dialog */}
        {showCameraPermission && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full">
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">Accès à la caméra</h3>
                <p className="text-gray-600">Cette application souhaite accéder à votre caméra pour scanner les codes-barres. Voulez-vous autoriser l'accès?</p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={handleCameraPermissionCancel}
                  className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition"
                >
                  Annuler
                </button>
                <button
                  onClick={handleCameraPermissionConfirm}
                  className="flex-1 px-6 py-3 text-white rounded-lg font-semibold hover:opacity-90 transition"
                  style={{ backgroundColor: '#232c63' }}
                >
                  Autoriser
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Admin Dashboard
  if (user.role === 'admin') {
    return (
      <div className="min-h-screen w-full bg-gradient-to-br from-purple-50 to-pink-50">
        {/* Header */}
        <header className="bg-white shadow-sm border-b">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-3">
                <img src={imgLoginScreen} alt="Logo" className="h-12" />
                <div>
                  <h1 className="text-xl font-bold text-gray-900">Interface Administrateur</h1>
                  <p className="text-sm text-gray-500">Bienvenue, {user.name}</p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition"
              >
                Déconnexion
              </button>
            </div>
          </div>
        </header>

        {/* Technician Illustration */}
        <div className="flex justify-center py-8">
          <img 
            src={imgTechnician} 
            alt="Technician" 
            className="h-56 object-contain"
          />
        </div>

        {/* Main Content - Upload Page */}
        <main className="max-w-4xl mx-auto px-4 py-12">
          {/* Navigation Tabs */}
          <div className="flex gap-4 mb-6">
            <button
              onClick={() => setAdminPage('upload')}
              className={`px-6 py-3 rounded-lg font-semibold transition ${
                adminPage === 'upload'
                  ? 'text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-100'
              }`}
              style={adminPage === 'upload' ? { backgroundColor: '#232c63' } : {}}
            >
              📤 Importer CSV
            </button>
            <button
              onClick={() => setAdminPage('qr')}
              className={`px-6 py-3 rounded-lg font-semibold transition ${
                adminPage === 'qr'
                  ? 'text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-100'
              }`}
              style={adminPage === 'qr' ? { backgroundColor: '#232c63' } : {}}
            >
              🔲 Générer QR Codes
            </button>
          </div>

          {adminPage === 'upload' && <CSVUploader />}
          {adminPage === 'qr' && <QRGenerator />}
        </main>

        {/* Camera Permission Dialog */}
        {showCameraPermission && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full">
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">Accès à la caméra</h3>
                <p className="text-gray-600">Cette application souhaite accéder à votre caméra pour scanner les codes-barres. Voulez-vous autoriser l'accès?</p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={handleCameraPermissionCancel}
                  className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition"
                >
                  Annuler
                </button>
                <button
                  onClick={handleCameraPermissionConfirm}
                  className="flex-1 px-6 py-3 text-white rounded-lg font-semibold hover:opacity-90 transition"
                  style={{ backgroundColor: '#232c63' }}
                >
                  Autoriser
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}