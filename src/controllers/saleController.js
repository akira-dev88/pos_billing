const Sale = require('../models/Sale');

const saleController = {
    async create(req, res) {
        try {
            const { items, ...saleData } = req.body;
            
            if (!items || items.length === 0) {
                return res.status(400).json({ error: 'Sale must include items' });
            }
            
            saleData.user_id = req.user.id;
            
            const sale = await Sale.create(saleData, items);
            res.status(201).json(sale);
        } catch (error) {
            console.error('Sale creation error:', error);
            res.status(500).json({ error: error.message });
        }
    },

    async getAll(req, res) {
        try {
            const sales = await Sale.findAll(req.query);
            res.json(sales);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    async getOne(req, res) {
        try {
            const sale = await Sale.findById(req.params.id);
            if (!sale) {
                return res.status(404).json({ error: 'Sale not found' });
            }
            res.json(sale);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }
};

module.exports = saleController;