require('dotenv').config(); 
const { google } = require('googleapis');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

function checkEnvironmentVariables() {
    const requiredVars = [
        'GOOGLE_SHEETS_CREDENTIALS', 
        'SPREADSHEET_ID',
        'OWNER_NUMBER',
        'GROUP_NAME'
    ];
    
    const missingVars = requiredVars.filter(varName => {
        return !process.env[varName];
    });
    
    if (missingVars.length > 0) {
        console.error('Missing required environment variables:', missingVars);
        console.log('Please check your .env file');
        process.exit(1);
    }
    
    console.log('All environment variables are set');
}

function parseFinancialMessage(message) {
    const cleanMessage = message.toLowerCase().trim();

    const categories = {
        food: ['food', 'lunch', 'dinner', 'coffee', 'breakfast'],
        transport: ['transport', 'gojek', 'grab'],
        shopping: ['shopping'],
        entertainment: ['entertainment', 'movie', 'netflix', 'game', 'spotify'],
        income: ['income']
    };

    const patterns = {
        categoryAmount: /^(\w+)\s+(\d+)$/,
        incomePattern: /(?:income|salary|earned|received)\s+(\d+)/,
    }

    let category = 'other';
    let amount = 0;
    let type ='expense';

    const match = cleanMessage.match(patterns.categoryAmount);

    if (match) {
        const [, categoryWord, amountStr] = match;
        for (const [cat, keywords] of Object.entries(categories)) {
            if (keywords.includes(categoryWord) || categoryWord === cat) {
                category = cat;
                break;
            }
        }
        
        amount = parseInt(amountStr);

        if (category === 'income' || categoryWord === 'income') {
            type = 'income';
            category = 'income';
        }

        return {
            success: true,
            category: category,
            amount: amount,
            type: type,
            originalMessage: message,
            format: 'category-amount'
        }
    }

    return {
        success: false,
        error: 'Could not parse message format',
        originalMessage: message,
        suggestion: 'Try formats like: "food 5000" or "transport 1500"'
    }
}

async function setupGoogleSheets() {
    try {
        console.log('Setting up Google Sheets...');
        const credentials = JSON.parse(process.env.GOOGLE_SHEETS_CREDENTIALS);
        
        console.log('Credentials parsed successfully');
        console.log('Client email:', credentials.client_email);
        
        const auth = new google.auth.GoogleAuth({
            credentials: credentials,
            scopes: ['https://www.googleapis.com/auth/spreadsheets']
        });
        
        console.log('GoogleAuth created, getting auth client...');
        const authClient = await auth.getClient();
        console.log('Auth client obtained successfully');
        
        const sheets = google.sheets({ version: 'v4', auth: authClient });
        
        return sheets;
    } catch (error) {
        console.error('Error in setupGoogleSheets:', error.message);
        console.error('Full error:', error);
        throw error;
    }
}

async function recordTransaction(data) {
    try{
        const sheets = await setupGoogleSheets();

        const now = new Date();
        const rowData = [
            now.toISOString().split('T')[0],
            data.category,
            data.amount,
            data.type,
            'WhatsApp Bot',
            data.originalMessage
        ];

        const response = await sheets.spreadsheets.values.append({
            spreadsheetId: process.env.SPREADSHEET_ID,
            range: 'Sheet1!A:F',
            valueInputOption: 'RAW',
            resource: {
                values: [rowData]
            }
        });

        console.log(`Added row ${response.data.updates.updatedRows}`);
        return { success: true, rowsAdded: response.data.updates.updatedRows };

    } catch (error) {
        console.error('Error saving to Google Sheets:', error.message);
        return { success: false, error: error.message };
    }
}

async function startWhatsAppBot() {
    console.log('Starting WhatsApp Bot with whatsapp-web.js...');
    
    let messageCount = 0;
    
    try {
        const client = new Client({
            authStrategy: new LocalAuth({
                clientId: "financial-bot"
            }),
            puppeteer: {
                headless: false,
                timeout: 120000,
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-gpu',
                    '--disable-extensions',
                    '--disable-web-security',
                    '--disable-background-timer-throttling',
                    '--disable-backgrounding-occluded-windows',
                    '--disable-renderer-backgrounding',
                    '--disable-features=TranslateUI',
                    '--disable-ipc-flooding-protection',
                    '--memory-pressure-off',
                    '--max_old_space_size=4096',
                    '--disable-blink-features=AutomationControlled',
                    '--disable-features=VizDisplayCompositor',
                    '--disable-software-rasterizer'
                ]
            }
        });

        client.on('qr', (qr) => {
            console.log('Scan this QR code with your phone:');
            qrcode.generate(qr, { small: true });
            console.log('Open WhatsApp > Settings > Linked Devices > Link a Device');
        });

        client.on('ready', async () => {
            console.log('WhatsApp bot is ready!');

            console.log('Waiting for chats to load...');
            await new Promise(resolve => setTimeout(resolve, 3000));

            const groupName = process.env.GROUP_NAME;
            console.log(`Looking for "${groupName}" group...`);
            const allChats = await client.getChats();
            const targetGroup = allChats.find(chat => chat.isGroup && chat.name === groupName);
            
            if (!targetGroup) {
                console.log(`"${groupName}" group not found!`);
                console.log(`Please create a group named "${groupName}" and try again.`);
                return;
            }

            console.log(`Found "${groupName}" group!`);

            try {
                await targetGroup.sendMessage('Financial bot is ready! Send messages like "food 5000"');
                console.log(`Sent ready message to ${groupName} group`);
            } catch (error) {
                console.log('Failed to send ready message:', error.message);
            }

            console.log(`Bot is now monitoring "${groupName}" group and your private chat!`);
            console.log('Send "food 5000" to test the bot');

            client.targetGroupId = targetGroup.id._serialized;
            client.ownerNumber = process.env.OWNER_NUMBER + '@c.us';
            
            setInterval(async () => {
                console.log(`\n[STATUS] Bot is running. Messages received: ${messageCount}`);
                console.log(`[STATUS] Current time: ${new Date().toLocaleString()}`);
                
                try {
                    const state = await client.getState();
                    console.log(`[STATUS] Connection state: ${state}`);
                } catch (error) {
                    console.log(`[STATUS] Error getting state: ${error.message}`);
                }
            }, 30000);
        });

        client.on('message', async (message) => {
            
            if (!client.targetGroupId) {
                console.log(`   Ignoring: Group ID not set yet`);
                return;
            }
            
            const isFromGroup = message.from === client.targetGroupId;
            const isFromOwner = message.from === client.ownerNumber;
            
            if (!isFromGroup && !isFromOwner) {
                console.log(`   Ignoring: Not from authorized source`);
                return;
            }
            
            messageCount++;
            console.log(`\n=== NEW MESSAGE RECEIVED (${messageCount}) ===`);
            console.log(`   From: ${message.from}`);
            console.log(`   Body: "${message.body}"`);
            console.log(`   Time: ${new Date().toLocaleTimeString()}`);

            if (message.fromMe) {
                const botMessages = [
                    'Financial bot is ready! Send messages like "food 5000"',
                    'Test message - if you see this, the bot can send messages!',
                    'Recorded:',
                    'Failed to save transaction'
                ];
                
                const isAutomaticBotMessage = botMessages.some(botMsg => 
                    message.body.includes(botMsg)
                );
                
                if (isAutomaticBotMessage) {
                    console.log(`   Ignoring: Automatic bot message`);
                    return;
                }
                
                console.log(`   Processing: User message from same account`);
            }

            let messageSource = isFromGroup ? process.env.GROUP_NAME + ' group' : 'private chat';
            if (message.fromMe) {
                messageSource += ' (your account)';
            }
            console.log(`\nProcessing message from ${messageSource}:`);
            console.log(`   "${message.body}"`);
            
            const parsed = parseFinancialMessage(message.body);
            
            if (parsed.success) {
                console.log(`Financial transaction: ${parsed.category} $${parsed.amount}`);
                
                const result = await recordTransaction(parsed);
                
                if (result.success) {
                    const confirmationMessage = `Recorded: ${parsed.category} expense of $${parsed.amount.toFixed(2)}`;
                    await message.reply(confirmationMessage);
                    console.log('Saved to Google Sheets and replied');
                } else {
                    await message.reply('Failed to save transaction');
                    console.log('Google Sheets error:', result.error);
                }
            } else {
                if (message.body.match(/\d+/)) {
                    await message.reply(`${parsed.error}\n${parsed.suggestion}`);
                    console.log('Sent help message');
                }
            }
        });

        client.on('message_create', async (message) => {
            if (!client.targetGroupId) {
                return;
            }
            
            const isFromGroup = message.from === client.targetGroupId;
            const isFromOwner = message.from === client.ownerNumber;
            
            if (!isFromGroup && !isFromOwner) {
                return;
            }
            
            if (message.fromMe) {
                const botMessages = [
                    'Financial bot is ready! Send messages like "food 5000"',
                    'Test message - if you see this, the bot can send messages!',
                    'Recorded:',
                    'Failed to save transaction'
                ];
                
                const isAutomaticBotMessage = botMessages.some(botMsg => 
                    message.body.includes(botMsg)
                );
                
                if (isAutomaticBotMessage) {
                    return;
                }
            }
            
            let messageSource = isFromGroup ? process.env.GROUP_NAME + ' group' : 'private chat';
            if (message.fromMe) {
                messageSource += ' (your account)';
            }
            console.log(`\n[FALLBACK] Processing via message_create from ${messageSource}: "${message.body}"`);
            
            const parsed = parseFinancialMessage(message.body);
            
            if (parsed.success) {
                console.log(`[FALLBACK] Financial transaction: ${parsed.category} $${parsed.amount}`);
                
                const result = await recordTransaction(parsed);
                
                if (result.success) {
                    const confirmationMessage = `Recorded: ${parsed.category} expense of $${parsed.amount.toFixed(2)}`;
                    try {
                        await message.reply(confirmationMessage);
                        console.log('[FALLBACK] Saved to Google Sheets and replied');
                    } catch (error) {
                        console.log('[FALLBACK] Error replying:', error.message);
                    }
                } else {
                    try {
                        await message.reply('Failed to save transaction');
                        console.log('[FALLBACK] Google Sheets error:', result.error);
                    } catch (error) {
                        console.log('[FALLBACK] Error replying with error:', error.message);
                    }
                }
            } else {
                if (message.body.match(/\d+/)) {
                    try {
                        await message.reply(`${parsed.error}\n${parsed.suggestion}`);
                        console.log('[FALLBACK] Sent help message');
                    } catch (error) {
                        console.log('[FALLBACK] Error sending help:', error.message);
                    }
                }
            }
        });

        client.on('auth_failure', (message) => {
            console.error('Authentication failed:', message);
        });

        client.on('disconnected', (reason) => {
            console.log('WhatsApp disconnected:', reason);
        });

        let retryCount = 0;
        const maxRetries = 3;
        
        while (retryCount < maxRetries) {
            try {
                console.log(`Attempt ${retryCount + 1} to initialize WhatsApp client...`);
                await client.initialize();
                console.log('WhatsApp client initialized successfully');
                return client;
            } catch (error) {
                retryCount++;
                console.error(`Error during client initialization (attempt ${retryCount}):`, error.message);
                
                if (error.message.includes('Execution context was destroyed')) {
                    console.log('Browser context was destroyed. This might be due to memory issues or WhatsApp Web detection.');
                    if (retryCount < maxRetries) {
                        console.log(`Retrying in 5 seconds... (${retryCount}/${maxRetries})`);
                        await new Promise(resolve => setTimeout(resolve, 5000));
                        continue;
                    } else {
                        console.log('Max retries reached. Consider using a different approach.');
                    }
                }
                
                if (retryCount >= maxRetries) {
                    throw error;
                }
            }
        }
        
    } catch (error) {
        console.error('Error starting WhatsApp bot:', error);
        throw error;
    }
}

function generateSummary(period = 'today') {
}

async function startBot() {
    try {
        console.log('Initializing bot components...');
        
        checkEnvironmentVariables();
        
        await startWhatsAppBot();
        
        console.log('Financial bot is running!');
        console.log('Send "food 5000" to any group to test');
        
    } catch (error) {
        console.error('Error starting bot:', error.message);
        process.exit(1);
    }
}

startBot();
