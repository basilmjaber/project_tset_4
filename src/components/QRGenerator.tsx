import { useState, useEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import jsPDF from 'jspdf';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import imgLoginScreen from "figma:asset/f32fe4174e1388150f662137c9e22e662da20c29.png";

interface Equipment {
  nom: string;
  modele: string;
  client: string;
  agence: string;
  statut: string;
}

export function QRGenerator() {
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredEquipment, setFilteredEquipment] = useState<Equipment[]>([]);
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null);

  useEffect(() => {
    fetchAllEquipment();
  }, []);

  useEffect(() => {
    if (searchQuery.trim()) {
      const filtered = equipment.filter(eq =>
        eq.nom.toLowerCase().includes(searchQuery.toLowerCase()) ||
        eq.modele.toLowerCase().includes(searchQuery.toLowerCase()) ||
        eq.client.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredEquipment(filtered);
    } else {
      setFilteredEquipment([]);
    }
  }, [searchQuery, equipment]);

  const fetchAllEquipment = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-c3210e8f/equipment/all`,
        {
          headers: {
            'Authorization': `Bearer ${publicAnonKey}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error('Erreur lors du chargement des équipements');
      }

      const data = await response.json();
      setEquipment(data.equipment || []);
    } catch (err) {
      console.error('Error fetching equipment:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const generatePDFForAll = async () => {
    setIsGenerating(true);

    try {
      const pdf = new jsPDF();
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      
      // Settings for QR code layout
      const qrSize = 50; // mm
      const labelHeight = 20; // mm for text below QR
      const totalBoxHeight = qrSize + labelHeight;
      const totalBoxWidth = qrSize + 10; // Add padding
      const margin = 10;
      const spacing = 5;
      
      // Calculate how many QR codes fit per page
      const codesPerRow = Math.floor((pageWidth - 2 * margin + spacing) / (totalBoxWidth + spacing));
      const rowsPerPage = Math.floor((pageHeight - 2 * margin + spacing) / (totalBoxHeight + spacing));
      const codesPerPage = codesPerRow * rowsPerPage;

      // Generate all QR codes in canvas elements first
      const qrCanvases: HTMLCanvasElement[] = [];
      
      for (let i = 0; i < equipment.length; i++) {
        const eq = equipment[i];
        
        // Create a temporary container
        const container = document.createElement('div');
        container.style.display = 'none';
        document.body.appendChild(container);
        
        // Create QR code component and render it
        const qrElement = document.createElement('div');
        container.appendChild(qrElement);
        
        // Use qrcode library to generate canvas
        const QRCodeLib = await import('qrcode');
        const canvas = document.createElement('canvas');
        await QRCodeLib.default.toCanvas(canvas, eq.nom, { width: 200 });
        
        qrCanvases.push(canvas);
        
        // Clean up
        document.body.removeChild(container);
        
        // Update progress
        setGenerationProgress((i + 1) / equipment.length * 100);
      }

      // Now add all QR codes to PDF
      for (let i = 0; i < equipment.length; i++) {
        const eq = equipment[i];
        
        // Add new page if needed
        if (i > 0 && i % codesPerPage === 0) {
          pdf.addPage();
        }

        const pageIndex = i % codesPerPage;
        const row = Math.floor(pageIndex / codesPerRow);
        const col = pageIndex % codesPerRow;

        const x = margin + col * (totalBoxWidth + spacing);
        const y = margin + row * (totalBoxHeight + spacing);

        const qrDataUrl = qrCanvases[i].toDataURL('image/png');

        // Add QR code image
        pdf.addImage(qrDataUrl, 'PNG', x, y, qrSize, qrSize);

        // Add logo (small, above QR)
        try {
          pdf.addImage(imgLoginScreen, 'PNG', x, y - 8, 20, 6);
        } catch (e) {
          console.log('Could not add logo');
        }

        // Add serial number below QR
        pdf.setFontSize(8);
        pdf.setFont('helvetica', 'bold');
        pdf.text(eq.nom, x + qrSize / 2, y + qrSize + 5, { align: 'center', maxWidth: qrSize });

        // Add model name if available
        if (eq.modele && eq.modele !== eq.nom) {
          pdf.setFontSize(6);
          pdf.setFont('helvetica', 'normal');
          pdf.text(eq.modele, x + qrSize / 2, y + qrSize + 10, { align: 'center', maxWidth: qrSize });
        }
      }

      // Save PDF
      pdf.save(`QR_Codes_Technicfile_${equipment.length}_equipements.pdf`);
    } catch (err) {
      console.error('Error generating PDF:', err);
      alert('Erreur lors de la génération du PDF');
    } finally {
      setIsGenerating(false);
      setGenerationProgress(0);
    }
  };

  const printSingleQR = (eq: Equipment) => {
    setSelectedEquipment(eq);
    
    // Create a new window for printing
    setTimeout(() => {
      window.print();
    }, 100);
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl shadow-lg p-8">
        <div className="flex items-center justify-center gap-3 p-6">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
          <span className="text-purple-900 font-medium text-lg">Chargement des équipements...</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="bg-white rounded-2xl shadow-lg p-8">
        <div className="mb-6">
          <h2 className="text-3xl font-light text-gray-800 mb-2">
            Génération de QR Codes
          </h2>
          <p className="text-sm text-gray-600">
            Générez des QR codes pour tous les équipements ou recherchez un équipement spécifique
          </p>
        </div>

        {/* Statistics */}
        <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-lg p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-600 mb-1">Total équipements</p>
              <p className="text-3xl font-bold text-gray-900">{equipment.length.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 mb-1">QR Codes prêts à générer</p>
              <p className="text-3xl font-bold text-purple-600">{equipment.length.toLocaleString()}</p>
            </div>
          </div>
        </div>

        {/* Options */}
        <div className="bg-gray-50 rounded-lg p-6 mb-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Options de génération</h3>
          <div className="space-y-2 text-sm text-gray-700">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              <span>Afficher le numéro de série (Nom)</span>
            </div>
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              <span>Afficher le modèle</span>
            </div>
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              <span>Afficher le logo Technicfile</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 flex items-center justify-center">
                <div className="w-3 h-3 bg-purple-600 rounded-sm"></div>
              </div>
              <span className="font-semibold">Taille: Moyenne (6×6 cm) - Recommandé</span>
            </div>
          </div>
        </div>

        {/* Generate All Button */}
        <button
          onClick={generatePDFForAll}
          disabled={isGenerating || equipment.length === 0}
          className="w-full text-white font-semibold py-4 px-6 rounded-lg shadow-lg transition-all duration-200 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none mb-6 flex items-center justify-center gap-2"
          style={{ backgroundColor: '#232c63' }}
        >
          {isGenerating ? (
            <>
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              Génération en cours...
            </>
          ) : (
            <>
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Télécharger PDF ({equipment.length.toLocaleString()} QR Codes)
            </>
          )}
        </button>

        {/* Progress Bar */}
        {isGenerating && (
          <div className="w-full bg-gray-200 rounded-full h-2.5 mb-4">
            <div
              className="bg-purple-600 h-2.5 rounded-full"
              style={{ width: `${generationProgress}%` }}
            ></div>
          </div>
        )}

        {/* Search for specific equipment */}
        <div className="border-t pt-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            🔍 Rechercher un équipement spécifique
          </h3>
          
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher par Nom, Modèle ou Client..."
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent mb-4"
          />

          {/* Search Results */}
          {filteredEquipment.length > 0 && (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {filteredEquipment.slice(0, 20).map((eq, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition"
                >
                  <div className="flex-1">
                    <p className="font-semibold text-gray-900">{eq.nom}</p>
                    <p className="text-sm text-gray-600">{eq.modele}</p>
                    <p className="text-xs text-gray-500">{eq.client}</p>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {/* QR Preview */}
                    <div className="bg-white p-2 rounded border border-gray-200">
                      <QRCodeSVG value={eq.nom} size={60} />
                    </div>
                    
                    {/* Print Button */}
                    <button
                      onClick={() => printSingleQR(eq)}
                      className="px-4 py-2 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700 transition flex items-center gap-2"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                      </svg>
                      Imprimer
                    </button>
                  </div>
                </div>
              ))}
              
              {filteredEquipment.length > 20 && (
                <p className="text-center text-sm text-gray-500 py-2">
                  ... et {filteredEquipment.length - 20} autres résultats
                </p>
              )}
            </div>
          )}

          {searchQuery && filteredEquipment.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              Aucun équipement trouvé
            </div>
          )}
        </div>
      </div>

      {/* Print Template (hidden, only for printing single QR) */}
      {selectedEquipment && (
        <div className="hidden print:block print:fixed print:inset-0 print:bg-white print:flex print:items-center print:justify-center">
          <div className="text-center">
            <img src={imgLoginScreen} alt="Logo" className="h-12 mx-auto mb-4" />
            <QRCodeSVG value={selectedEquipment.nom} size={200} />
            <p className="text-xl font-bold mt-4">{selectedEquipment.nom}</p>
            <p className="text-gray-600 mt-2">{selectedEquipment.modele}</p>
            <p className="text-sm text-gray-500 mt-1">{selectedEquipment.client}</p>
          </div>
        </div>
      )}
    </>
  );
}