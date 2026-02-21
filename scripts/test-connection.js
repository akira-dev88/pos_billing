const axios = require('axios');

const API_URL = 'http://localhost:3000/api';

async function testConnection() {
    console.log('🔍 Testing POS API Connection...\n');
    
    try {
        // Test health endpoint
        console.log('📡 Testing health endpoint...');
        const healthRes = await axios.get(`${API_URL}/health`);
        console.log('✅ Health check:', healthRes.data);
        console.log('');
        
        // Test login
        console.log('🔐 Testing login...');
        const loginRes = await axios.post(`${API_URL}/auth/login`, {
            username: 'admin',
            password: 'admin123'
        });
        
        console.log('✅ Login successful!');
        console.log('👤 User:', loginRes.data.user);
        console.log('🔑 Token:', loginRes.data.token.substring(0, 30) + '...');
        console.log('');
        
        // Test getting products with token
        console.log('📦 Testing products endpoint...');
        const productsRes = await axios.get(`${API_URL}/products`, {
            headers: { Authorization: `Bearer ${loginRes.data.token}` }
        });
        
        console.log(`✅ Found ${productsRes.data.length} products`);
        if (productsRes.data.length > 0) {
            console.log('📊 Sample product:', {
                id: productsRes.data[0].id,
                name: productsRes.data[0].name,
                price: productsRes.data[0].price
            });
        }
        console.log('');
        
        console.log('🎉 All tests passed! API is working correctly.');
        
    } catch (error) {
        console.error('❌ Test failed:');
        if (error.code === 'ECONNREFUSED') {
            console.error('   Cannot connect to server. Make sure the server is running on port 3000');
        } else if (error.response) {
            console.error(`   Status: ${error.response.status}`);
            console.error(`   Error:`, error.response.data);
        } else {
            console.error('   Error:', error.message);
        }
    }
}

// Run if called directly
if (require.main === module) {
    testConnection();
}

module.exports = testConnection;