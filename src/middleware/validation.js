const validators = require('../utils/validators');

const validate = (validator) => {
    return (req, res, next) => {
        const result = validators[validator](req.body);
        
        if (!result.isValid) {
            return res.status(400).json({
                error: 'Validation failed',
                details: result.errors
            });
        }
        
        next();
    };
};

const validateProduct = validate('validateProduct');
const validateSale = validate('validateSale');
const validateUser = validate('validateUser');
const validateCustomer = validate('validateCustomer');

module.exports = {
    validateProduct,
    validateSale,
    validateUser,
    validateCustomer
};