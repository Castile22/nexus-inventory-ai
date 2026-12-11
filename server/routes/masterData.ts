import { Router, Request, Response } from 'express';
import { db } from '../database';
import { resetDatabaseWithPreset, clearInventory } from '../seedData';

export const masterDataRouter = Router();

// --- Business Profile ---
masterDataRouter.get('/profile', (req: Request, res: Response) => {
  try {
    const profile = db.prepare('SELECT * FROM business_profile LIMIT 1').get();
    res.json({ success: true, data: profile });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

masterDataRouter.put('/profile', (req: Request, res: Response) => {
  try {
    const {
      name, type, currency, currency_symbol, tax_rate, tax_inclusive,
      low_stock_threshold, address, phone, email, receipt_header, receipt_footer,
      theme, holding_cost_rate, order_cost
    } = req.body;

    db.prepare(`
      UPDATE business_profile SET
        name = COALESCE(?, name),
        type = COALESCE(?, type),
        currency = COALESCE(?, currency),
        currency_symbol = COALESCE(?, currency_symbol),
        tax_rate = COALESCE(?, tax_rate),
        tax_inclusive = COALESCE(?, tax_inclusive),
        low_stock_threshold = COALESCE(?, low_stock_threshold),
        address = COALESCE(?, address),
        phone = COALESCE(?, phone),
        email = COALESCE(?, email),
        receipt_header = COALESCE(?, receipt_header),
        receipt_footer = COALESCE(?, receipt_footer),
        theme = COALESCE(?, theme),
        holding_cost_rate = COALESCE(?, holding_cost_rate),
        order_cost = COALESCE(?, order_cost)
      WHERE id = 'prof_1'
    `).run(
      name, type, currency, currency_symbol, tax_rate, tax_inclusive,
      low_stock_threshold, address, phone, email, receipt_header, receipt_footer,
      theme, holding_cost_rate, order_cost
    );

    const updated = db.prepare('SELECT * FROM business_profile LIMIT 1').get();
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

masterDataRouter.post('/profile/preset', (req: Request, res: Response) => {
  try {
    const { presetType } = req.body;
    resetDatabaseWithPreset(presetType || 'retail');
    res.json({ success: true, message: `Switched preset to ${presetType}` });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * Empty the inventory so the user can key in their own products.
 * Keeps categories / suppliers / locations / customers / business profile.
 * The demo dataset can be restored later via POST /api/profile/preset.
 */
masterDataRouter.post('/profile/clear-inventory', (req: Request, res: Response) => {
  try {
    const result = clearInventory();
    res.json({
      success: true,
      data: result,
      message: `Inventory cleared (${result.removedProducts} products removed). Add your own products in Inventory.`
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// --- Categories ---
masterDataRouter.get('/categories', (req: Request, res: Response) => {
  try {
    const categories = db.prepare('SELECT * FROM categories ORDER BY name ASC').all();
    res.json({ success: true, data: categories });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

masterDataRouter.post('/categories', (req: Request, res: Response) => {
  try {
    const { name, description, business_type, icon, color } = req.body;
    const id = `cat_${Date.now()}`;
    db.prepare('INSERT INTO categories (id, name, description, business_type, icon, color) VALUES (?, ?, ?, ?, ?, ?)').run(
      id, name, description || '', business_type || 'retail', icon || 'Folder', color || '#3b82f6'
    );
    const created = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
    res.json({ success: true, data: created });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// --- Suppliers ---
masterDataRouter.get('/suppliers', (req: Request, res: Response) => {
  try {
    const suppliers = db.prepare('SELECT * FROM suppliers ORDER BY name ASC').all();
    res.json({ success: true, data: suppliers });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

masterDataRouter.post('/suppliers', (req: Request, res: Response) => {
  try {
    const { name, contact_person, email, phone, address, lead_time_days, payment_terms, notes } = req.body;
    const id = `sup_${Date.now()}`;
    db.prepare(`
      INSERT INTO suppliers (id, name, contact_person, email, phone, address, lead_time_days, payment_terms, rating, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, name, contact_person || '', email || '', phone || '', address || '', lead_time_days || 7, payment_terms || 'Net 30', 5.0, notes || '');
    const created = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(id);
    res.json({ success: true, data: created });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// --- Locations ---
masterDataRouter.get('/locations', (req: Request, res: Response) => {
  try {
    const locations = db.prepare('SELECT * FROM locations ORDER BY name ASC').all();
    res.json({ success: true, data: locations });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// --- Customers ---
masterDataRouter.get('/customers', (req: Request, res: Response) => {
  try {
    const customers = db.prepare('SELECT * FROM customers ORDER BY total_spent DESC').all();
    res.json({ success: true, data: customers });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

masterDataRouter.post('/customers', (req: Request, res: Response) => {
  try {
    const { name, email, phone, address, notes } = req.body;
    const id = `cust_${Date.now()}`;
    db.prepare(`
      INSERT INTO customers (id, name, email, phone, address, loyalty_points, total_spent, notes, created_at)
      VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?)
    `).run(id, name, email || '', phone || '', address || '', notes || '', new Date().toISOString());
    const created = db.prepare('SELECT * FROM customers WHERE id = ?').get(id);
    res.json({ success: true, data: created });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});
