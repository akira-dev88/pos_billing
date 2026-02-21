const Customer = require('../models/Customer');

const customerController = {
    async create(req, res) {
        try {
            const customer = await Customer.create(req.body);
            res.status(201).json(customer);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    async getAll(req, res) {
        try {
            const customers = await Customer.findAll();
            res.json(customers);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    async getOne(req, res) {
        try {
            const customer = await Customer.findById(req.params.id);
            if (!customer) {
                return res.status(404).json({ error: 'Customer not found' });
            }
            res.json(customer);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    async update(req, res) {
        try {
            const customer = await Customer.update(req.params.id, req.body);
            if (!customer) {
                return res.status(404).json({ error: 'Customer not found' });
            }
            res.json(customer);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }
};

module.exports = customerController;