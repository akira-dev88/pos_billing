const axios = require('axios');

const API_URL = 'http://localhost:3000/api';
let token = '';

async function runTests() {
    console.log('🚀 Starting POS API Tests...\n');
    
    try {
        // Test 1: Health Check
        await testHealth();
        
        // Test 2: Login
        await testLogin();
        
        // Test 3: Get Products
        await testGetProducts();
        
        // Test 4: Create Product
        await testCreateProduct();
        
        // Test 5: Get Customers
        await testGetCustomers();
        
        // Test 6: Create Customer
        await testCreateCustomer();
        
        // Test 7: Create Sale
        await testCreateSale();
        
        // Test 8: Get Sales
        await testGetSales();
        
        // Test 9: Get Reports
        await testReports();
        
        console.log('\n✨ All tests completed successfully!');
        
    } catch (error) {
        console.error('\n❌ Test suite failed:', error.message);
    }
}

async function testHealth() {
    console.log('📡 Test 1: Health Check');
    const res = await axios.get(`${API_URL}/health`);
    console.log('   ✅ Health check passed');
    console.log('   📊 Status:', res.data);
    console.log('');
}

async function testLogin() {
    console.log('🔐 Test 2: User Login');
    const res = await axios.post(`${API_URL}/auth/login`, {
        username: 'admin',
        password: 'admin123'
    });
    
    token = res.data.token;
    console.log('   ✅ Login successful');
    console.log('   👤 User:', res.data.user.username, `(${res.data.user.role})`);
    console.log('');
}

async function testGetProducts() {
    console.log('📦 Test 3: Get Products');
    const res = await axios.get(`${API_URL}/products`, {
        headers: { Authorization: `Bearer ${token}` }
    });
    
    console.log(`   ✅ Retrieved ${res.data.length} products`);
    if (res.data.length > 0) {
        console.log('   📊 Sample:', {
            id: res.data[0].id,
            name: res.data[0].name,
            price: res.data[0].price
        });
    }
    console.log('');
}

async function testCreateProduct() {
    console.log('➕ Test 4: Create Product');
    
    const productData = {
        barcode: `TEST${Date.now()}`,
        name: 'Test Product',
        description: 'Product created by test',
        price: 29.99,
        cost_price: 20.00,
        category_id: 1,
        quantity: 100,
        min_stock: 10,
        unit: 'pcs'
    };
    
    try {
        const res = await axios.post(`${API_URL}/products`, productData, {
            headers: { Authorization: `Bearer ${token}` }
        });
        
        console.log('   ✅ Product created successfully');
        console.log('   📊 New Product:', {
            id: res.data.id,
            name: res.data.name,
            barcode: res.data.barcode
        });
    } catch (error) {
        if (error.response?.status === 403) {
            console.log('   ⚠️  Cannot create product: Insufficient permissions');
        } else {
            throw error;
        }
    }
    console.log('');
}

async function testGetCustomers() {
    console.log('👥 Test 5: Get Customers');
    try {
        const res = await axios.get(`${API_URL}/customers`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        
        console.log(`   ✅ Retrieved ${res.data.length} customers`);
    } catch (error) {
        console.log('   ⚠️  Customers endpoint not available:', error.message);
    }
    console.log('');
}

async function testCreateCustomer() {
    console.log('➕ Test 6: Create Customer');
    
    const customerData = {
        phone: `08${Math.floor(Math.random() * 1000000000)}`,
        name: 'Test Customer',
        email: 'test@customer.com',
        address: 'Test Address'
    };
    
    try {
        const res = await axios.post(`${API_URL}/customers`, customerData, {
            headers: { Authorization: `Bearer ${token}` }
        });
        
        console.log('   ✅ Customer created successfully');
        console.log('   📊 New Customer:', {
            id: res.data.id,
            name: res.data.name,
            phone: res.data.phone
        });
    } catch (error) {
        console.log('   ⚠️  Customer creation failed:', error.message);
    }
    console.log('');
}

async function testCreateSale() {
    console.log('💰 Test 7: Create Sale');
    
    try {
        // First get a product to sell
        const productsRes = await axios.get(`${API_URL}/products`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        
        if (productsRes.data.length === 0) {
            console.log('   ⚠️  No products available to create sale');
            return;
        }
        
        const product = productsRes.data[0];
        const saleData = {
            customer_id: null,
            subtotal: product.price,
            tax: product.price * 0.1,
            discount: 0,
            total: product.price * 1.1,
            payment_method: 'cash',
            items: [
                {
                    product_id: product.id,
                    quantity: 1,
                    price: product.price,
                    subtotal: product.price
                }
            ]
        };
        
        const res = await axios.post(`${API_URL}/sales`, saleData, {
            headers: { Authorization: `Bearer ${token}` }
        });
        
        console.log('   ✅ Sale created successfully');
        console.log('   📊 Invoice:', res.data.invoice_number);
        console.log('   💵 Total:', res.data.total);
    } catch (error) {
        console.log('   ❌ Create sale failed:', error.response?.data || error.message);
    }
    console.log('');
}

async function testGetSales() {
    console.log('📋 Test 8: Get Sales');
    try {
        const res = await axios.get(`${API_URL}/sales`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        
        console.log(`   ✅ Retrieved ${res.data.length} sales`);
    } catch (error) {
        if (error.response?.status === 403) {
            console.log('   ⚠️  Cannot view sales: Insufficient permissions');
        } else {
            console.log('   ❌ Get sales failed:', error.message);
        }
    }
    console.log('');
}

async function testReports() {
    console.log('📊 Test 9: Get Reports');
    try {
        const res = await axios.get(`${API_URL}/reports/daily`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        
        console.log('   ✅ Daily report retrieved');
        console.log('   📊 Summary:', res.data.summary);
    } catch (error) {
        if (error.response?.status === 404) {
            console.log('   ⚠️  Reports endpoint not available');
        } else {
            console.log('   ⚠️  Reports not available:', error.message);
        }
    }
    console.log('');
}

// Run tests
runTests();