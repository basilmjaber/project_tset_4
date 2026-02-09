import { useState } from 'react';
import { projectId, publicAnonKey } from '../utils/supabase/info';

export function CSVUploader() {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isDeleting, setIsDeleting] = useState(false);

  const parseCSV = (text: string): any[] => {
    // Remove BOM if present
    if (text.charCodeAt(0) === 0xFEFF) {
      text = text.substring(1);
    }

    const lines = text.split('\n').filter(line => line.trim());
    if (lines.length === 0) return [];

    // Detect delimiter (semicolon or comma)
    const firstLine = lines[0];
    const delimiter = firstLine.includes(';') ? ';' : ',';
    
    console.log('🔍 Detected delimiter:', delimiter === ';' ? 'semicolon (;)' : 'comma (,)');

    // Parse CSV line properly handling quotes
    const parseLine = (line: string): string[] => {
      const result: string[] = [];
      let current = '';
      let inQuotes = false;
      
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === delimiter && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      
      result.push(current.trim());
      return result;
    };

    // Get headers from first line
    const headers = parseLine(lines[0]);
    
    console.log('📋 CSV Headers detected:', headers);
    
    const data: any[] = [];
    
    // Parse each data row
    for (let i = 1; i < lines.length; i++) {
      const values = parseLine(lines[i]);
      const row: any = {};
      
      headers.forEach((header, index) => {
        row[header] = values[index] || '';
      });
      
      data.push(row);
    }
    
    return data;
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setError('');
    setUploadStatus('Lecture du fichier...');

    try {
      // Read file
      const text = await file.text();
      
      setUploadStatus('Analyse du CSV...');
      
      // Parse CSV
      const data = parseCSV(text);
      
      if (data.length === 0) {
        throw new Error('Le fichier CSV est vide');
      }

      console.log('📊 CSV Parsed - First row sample:', data[0]);
      console.log('📊 CSV Headers:', Object.keys(data[0]));
      console.log('📊 Total rows:', data.length);

      setUploadStatus(`Envoi de ${data.length} équipements au serveur...`);

      // Send to backend
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-c3210e8f/equipment/upload-csv`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${publicAnonKey}`,
          },
          body: JSON.stringify({ data }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        console.error('❌ Server error:', errorData);
        
        // Show available headers if provided
        if (errorData.sample) {
          console.log('📋 Available CSV headers:', errorData.sample);
        }
        
        throw new Error(errorData.error || 'Erreur lors de l\'upload');
      }

      const result = await response.json();
      console.log('✅ Upload success:', result);
      
      let message = `✅ ${result.count} équipements importés avec succès!`;
      if (result.duplicates > 0) {
        message += `\n\n⚠️ ${result.duplicates} doublons ont été ignorés`;
      }
      if (result.skipped > 0) {
        message += `\n⚠️ ${result.skipped} lignes sans numéro de série ont été ignorées`;
      }
      
      setUploadStatus(message);
      
    } catch (err) {
      console.error('Upload error:', err);
      setError(err instanceof Error ? err.message : 'Erreur inconnue');
      setUploadStatus('');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteAll = async () => {
    if (!confirm('⚠️ هل أنت متأكد من حذف ميع البيانات؟ لا يمكن التراجع عن هذا الإجراء.')) {
      return;
    }

    setIsDeleting(true);
    setError('');
    setUploadStatus('');

    try {
      console.log('🗑️ Deleting all equipment data...');

      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-c3210e8f/equipment/all`,
        {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${publicAnonKey}`,
          },
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Erreur lors de la suppression');
      }

      const result = await response.json();
      console.log('✅ Delete success:', result);
      setUploadStatus(`🗑️ ${result.message}`);
      
    } catch (err) {
      console.error('Delete error:', err);
      setError(err instanceof Error ? err.message : 'Erreur inconnue');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-lg p-8 max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">
        Importer les données CSV
      </h2>

      <div className="mb-6">
        <label 
          htmlFor="csv-upload" 
          className="block w-full cursor-pointer"
        >
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-purple-400 transition">
            <svg 
              className="w-12 h-12 mx-auto mb-4 text-gray-400" 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path 
                strokeLinecap="round" 
                strokeLinejoin="round" 
                strokeWidth={2} 
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" 
              />
            </svg>
            <p className="text-gray-600 mb-2">
              {isUploading ? 'Upload en cours...' : 'Cliquez pour sélectionner un fichier CSV'}
            </p>
            <p className="text-sm text-gray-400">
              Fichiers CSV uniquement
            </p>
          </div>
          <input
            id="csv-upload"
            type="file"
            accept=".csv"
            onChange={handleFileUpload}
            disabled={isUploading}
            className="hidden"
          />
        </label>
      </div>

      {isUploading && (
        <div className="flex items-center justify-center gap-3 p-4 bg-blue-50 rounded-lg">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
          <span className="text-blue-900 font-medium">{uploadStatus}</span>
        </div>
      )}

      {uploadStatus && !isUploading && !error && (
        <div className="p-4 bg-green-50 rounded-lg">
          <p className="text-green-900 font-medium">{uploadStatus}</p>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 rounded-lg">
          <p className="text-red-900 font-medium">❌ {error}</p>
        </div>
      )}

      {/* Delete All Button */}
      <div className="mt-8 pt-6 border-t border-gray-200">
        <button
          onClick={handleDeleteAll}
          disabled={isDeleting || isUploading}
          className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-red-500 hover:bg-red-600 text-white font-medium rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <svg 
            className="w-5 h-5" 
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              strokeWidth={2} 
              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" 
            />
          </svg>
          {isDeleting ? 'Suppression en cours...' : 'Supprimer toutes les données'}
        </button>
        <p className="text-xs text-gray-500 text-center mt-2">
          ⚠️ Utilisez cette option avant de charger un nouveau fichier CSV
        </p>
      </div>
    </div>
  );
}