import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.tsx";

const app = new Hono();

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Health check endpoint
app.get("/make-server-c3210e8f/health", (c) => {
  return c.json({ status: "ok" });
});

// Upload CSV data
app.post("/make-server-c3210e8f/equipment/upload-csv", async (c) => {
  try {
    const body = await c.req.json();
    const { data } = body;

    if (!Array.isArray(data) || data.length === 0) {
      return c.json({ error: 'CSV data is required' }, 400);
    }

    console.log(`Uploading ${data.length} equipment records...`);
    
    // Log first row to debug
    console.log('First row sample:', JSON.stringify(data[0]));
    console.log('Available headers:', Object.keys(data[0]));

    // Store each equipment record in KV store
    // Key format: equipment:{Nom}
    // Use a Map to handle duplicates - keep last occurrence
    const kvMap = new Map<string, any>();
    
    let skippedCount = 0;
    let duplicateCount = 0;
    
    for (const row of data) {
      // Try to find the Nom field (handle different casings and spaces)
      const nomValue = row.Nom || row.nom || row.NOM || row['Nom '] || '';
      
      if (!nomValue || !nomValue.trim()) {
        console.log('Skipping row without Nom:', JSON.stringify(row).substring(0, 100));
        skippedCount++;
        continue;
      }

      const key = `equipment:${nomValue.trim()}`;
      
      // Check if this key already exists in our map
      if (kvMap.has(key)) {
        console.log(`Duplicate Nom found: ${nomValue.trim()} - keeping latest`);
        duplicateCount++;
      }
      
      const value = {
        nom: nomValue.trim(),
        modele: row['Modèle'] || row['Modele'] || row['modèle'] || row['modele'] || '',
        dateLivraison: row['Date de livraison'] || '',
        dateExpirationGarantie: row["Date d'expiration de la garantie"] || '',
        client: row.Client || row.client || '',
        region: row.Region || row.region || '',
        ville: row.Ville || row.ville || '',
        agence: row['Libelle Agence'] || row['libelle agence'] || '',
        cycleMaintenance: row['Cycle Maintenance'] || '',
        fabricant: row.Fabricant || row.fabricant || '',
        dateReforme: row['Date de réforme'] || '',
        dateDebutGarantie: row['Date de début de garantie'] || '',
        statut: row.Statut || row.statut || '',
        dureeGarantie: row['Durée de garantie'] || '',
      };

      // Store in map (will overwrite duplicates)
      kvMap.set(key, value);
    }

    console.log(`Processed ${data.length} rows:`);
    console.log(`  - Valid records: ${kvMap.size}`);
    console.log(`  - Skipped (no Nom): ${skippedCount}`);
    console.log(`  - Duplicates removed: ${duplicateCount}`);

    if (kvMap.size === 0) {
      return c.json({ 
        error: 'No valid equipment records found. Please check that your CSV has a "Nom" column.',
        sample: data[0] ? Object.keys(data[0]) : []
      }, 400);
    }

    // Convert map to arrays
    const keys = Array.from(kvMap.keys());
    const values = Array.from(kvMap.values());
    
    await kv.mset(keys, values);
    
    console.log(`Successfully uploaded ${kvMap.size} equipment records`);

    return c.json({ 
      success: true, 
      count: kvMap.size,
      duplicates: duplicateCount,
      skipped: skippedCount,
      message: `${kvMap.size} équipements importés avec succès${duplicateCount > 0 ? ` (${duplicateCount} doublons ignorés)` : ''}` 
    });
  } catch (err) {
    console.log('Error in /equipment/upload-csv endpoint:', err);
    return c.json({ error: String(err) }, 500);
  }
});

// Search equipment by serial number (Nom)
app.get("/make-server-c3210e8f/equipment/search", async (c) => {
  try {
    const searchQuery = c.req.query('q');
    
    if (!searchQuery) {
      return c.json({ error: 'Search query is required' }, 400);
    }

    console.log(`Searching for equipment: ${searchQuery}`);

    // Try exact match first
    const exactKey = `equipment:${searchQuery.trim()}`;
    const exactMatch = await kv.get(exactKey);

    if (exactMatch) {
      console.log('Found exact match:', exactMatch);
      return c.json({ 
        found: true,
        equipment: exactMatch 
      });
    }

    // If no exact match, try prefix search
    const allEquipment = await kv.getByPrefix('equipment:');
    
    // Filter by partial match
    const matches = allEquipment.filter(item => 
      item.nom && item.nom.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (matches.length > 0) {
      console.log(`Found ${matches.length} partial matches`);
      return c.json({ 
        found: true,
        equipment: matches[0] // Return first match
      });
    }

    console.log('No matches found');
    return c.json({ 
      found: false,
      equipment: null 
    });
  } catch (err) {
    console.log('Error in /equipment/search endpoint:', err);
    return c.json({ error: String(err) }, 500);
  }
});

// Get all equipment (for testing/debugging)
app.get("/make-server-c3210e8f/equipment/all", async (c) => {
  try {
    // Fetch all equipment with pagination to avoid 1000 row limit
    const supabase = await import('jsr:@supabase/supabase-js@2.49.8').then(m => 
      m.createClient(
        Deno.env.get('SUPABASE_URL'),
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
      )
    );
    
    let allEquipment: any[] = [];
    let from = 0;
    const batchSize = 1000;
    let hasMore = true;
    
    // Fetch in batches to get all records
    while (hasMore) {
      const { data, error } = await supabase
        .from('kv_store_c3210e8f')
        .select('value')
        .like('key', 'equipment:%')
        .range(from, from + batchSize - 1);
      
      if (error) {
        console.error('Error fetching equipment batch:', error);
        break;
      }
      
      if (data && data.length > 0) {
        allEquipment = allEquipment.concat(data.map(d => d.value));
        from += batchSize;
        hasMore = data.length === batchSize; // Continue if we got a full batch
      } else {
        hasMore = false;
      }
    }
    
    console.log(`Fetched ${allEquipment.length} total equipment records`);
    
    return c.json({ 
      count: allEquipment.length,
      equipment: allEquipment
    });
  } catch (err) {
    console.log('Error in /equipment/all endpoint:', err);
    return c.json({ error: String(err) }, 500);
  }
});

// Delete all equipment (for reset)
app.delete("/make-server-c3210e8f/equipment/all", async (c) => {
  try {
    const allEquipment = await kv.getByPrefix('equipment:');
    const keys = allEquipment.map((_, index) => `equipment:${index}`);
    
    // Get all keys properly
    const allKeys: string[] = [];
    const prefix = 'equipment:';
    
    // We need to reconstruct keys from the stored data
    for (const item of allEquipment) {
      if (item.nom) {
        allKeys.push(`equipment:${item.nom}`);
      }
    }
    
    if (allKeys.length > 0) {
      await kv.mdel(allKeys);
    }
    
    return c.json({ 
      success: true,
      message: `Deleted ${allKeys.length} equipment records` 
    });
  } catch (err) {
    console.log('Error in DELETE /equipment/all endpoint:', err);
    return c.json({ error: String(err) }, 500);
  }
});

Deno.serve(app.fetch);