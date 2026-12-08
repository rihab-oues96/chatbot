const axios = require('axios');

const api = axios.create({
  baseURL: 'http://localhost:5000/api',
  validateStatus: () => true,
});

async function test() {
  try {
    // Create account
    console.log('📝 Creating test account...');
    const signupRes = await api.post('/auth/signup', {
      email: `test${Date.now()}@test.com`,
      username: `testuser${Date.now()}`,
      password: 'TestPass123!',
    });

    if (!signupRes.data.success) {
      console.error('Signup failed:', signupRes.data);
      return;
    }

    const { token, user } = signupRes.data.data;
    console.log('✅ Account created:', user.email);

    // Set auth header
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;

    // Create chat
    console.log('\n📝 Creating test chat...');
    const chatRes = await api.post('/chats', { title: 'Test Chat' });
    
    if (!chatRes.data.success) {
      console.error('Chat creation failed:', chatRes.data);
      return;
    }

    const { id: chatId } = chatRes.data.data;
    console.log('✅ Chat created:', chatId);

    // Send message
    console.log('\n📝 Sending test message...');
    const msgRes = await api.post('/messages', {
      chatId,
      content: 'Hello, can you tell me about yourself?',
    });

    console.log('\n📤 Response Status:', msgRes.status);
    console.log('📤 Response Data:', JSON.stringify(msgRes.data, null, 2));

    if (!msgRes.data.success) {
      console.error('\n❌ Message send failed!');
      if (msgRes.data.error) {
        console.error('Error:', msgRes.data.error);
      }
    } else {
      console.log('\n✅ Message sent successfully!');
    }
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

test();
