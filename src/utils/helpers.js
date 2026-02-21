const crypto = require('crypto');

const helpers = {
    generateInvoiceNumber() {
        const timestamp = Date.now().toString(36).toUpperCase();
        const random = crypto.randomBytes(4).toString('hex').toUpperCase();
        return `INV-${timestamp}-${random}`;
    },

    formatCurrency(amount) {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(amount);
    },

    calculateTax(subtotal, taxRate = 0.1) {
        return subtotal * taxRate;
    },

    calculateDiscount(subtotal, discountRate) {
        return subtotal * (discountRate / 100);
    },

    paginateResults(data, page = 1, limit = 10) {
        const startIndex = (page - 1) * limit;
        const endIndex = page * limit;
        
        const results = {
            data: data.slice(startIndex, endIndex),
            pagination: {
                current_page: page,
                per_page: limit,
                total: data.length,
                total_pages: Math.ceil(data.length / limit)
            }
        };
        
        if (endIndex < data.length) {
            results.pagination.next_page = page + 1;
        }
        
        if (startIndex > 0) {
            results.pagination.previous_page = page - 1;
        }
        
        return results;
    },

    sanitizeInput(str) {
        return str.replace(/[<>]/g, '');
    },

    generateBarcode() {
        const timestamp = Date.now().toString().slice(-8);
        const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        return `${timestamp}${random}`;
    }
};

module.exports = helpers;