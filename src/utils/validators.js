const validators = {
    validateProduct(product) {
        const errors = [];
        
        if (!product.name || product.name.trim().length < 3) {
            errors.push('Product name must be at least 3 characters long');
        }
        
        if (!product.price || product.price <= 0) {
            errors.push('Price must be greater than 0');
        }
        
        if (product.quantity !== undefined && product.quantity < 0) {
            errors.push('Quantity cannot be negative');
        }
        
        return {
            isValid: errors.length === 0,
            errors
        };
    },

    validateSale(sale) {
        const errors = [];
        
        if (!sale.items || sale.items.length === 0) {
            errors.push('Sale must include at least one item');
        }
        
        if (!sale.payment_method) {
            errors.push('Payment method is required');
        } else if (!['cash', 'card', 'mobile_payment'].includes(sale.payment_method)) {
            errors.push('Invalid payment method');
        }
        
        if (sale.items) {
            sale.items.forEach((item, index) => {
                if (!item.product_id) {
                    errors.push(`Item ${index + 1}: Product ID is required`);
                }
                if (!item.quantity || item.quantity <= 0) {
                    errors.push(`Item ${index + 1}: Quantity must be greater than 0`);
                }
                if (!item.price || item.price <= 0) {
                    errors.push(`Item ${index + 1}: Price must be greater than 0`);
                }
            });
        }
        
        return {
            isValid: errors.length === 0,
            errors
        };
    },

    validateUser(user) {
        const errors = [];
        
        if (!user.username || user.username.length < 3) {
            errors.push('Username must be at least 3 characters long');
        }
        
        if (!user.password || user.password.length < 6) {
            errors.push('Password must be at least 6 characters long');
        }
        
        if (!user.full_name || user.full_name.trim().length < 2) {
            errors.push('Full name is required');
        }
        
        if (user.email && !/^\S+@\S+\.\S+$/.test(user.email)) {
            errors.push('Invalid email format');
        }
        
        if (user.role && !['admin', 'cashier', 'manager'].includes(user.role)) {
            errors.push('Invalid role');
        }
        
        return {
            isValid: errors.length === 0,
            errors
        };
    },

    validateCustomer(customer) {
        const errors = [];
        
        if (!customer.name || customer.name.trim().length < 2) {
            errors.push('Customer name is required');
        }
        
        if (customer.phone && !/^[0-9+\-\s()]+$/.test(customer.phone)) {
            errors.push('Invalid phone number format');
        }
        
        if (customer.email && !/^\S+@\S+\.\S+$/.test(customer.email)) {
            errors.push('Invalid email format');
        }
        
        return {
            isValid: errors.length === 0,
            errors
        };
    }
};

module.exports = validators;