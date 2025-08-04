# WhatsApp Financial Tracker Bot

A personal finance tracking bot that integrates WhatsApp with Google Sheets for automated expense and income logging. 

## ⚠️ Important Notice

**This project uses WhatsApp Web.js, which is an unofficial API so please use at your own risk. This is for personal use only.**

## 🚀 Features

- **Real-time Expense Tracking**: Automatically logs expenses from WhatsApp messages
- **Google Sheets Integration**: Saves all transactions to a Google Sheets spreadsheet
- **Simple Message Parsing**: Recognizes simple message formats (e.g., "food 5000", "transport 1500")
- **Category Classification**: Automatically categorizes expenses (food, transport, shopping, etc.)
- **Income Tracking**: Supports income logging with "income" category
- **Multi-platform Support**: Works with targeted group chats.

## 🛠️ Tech Stack

- **Node.js** - Runtime environment
- **WhatsApp Web.js** - Unofficial WhatsApp Web API
- **Google Sheets API** - Data storage and management
- **Puppeteer** - Browser automation
- **dotenv** - Environment variable management

## 📋 Prerequisites

- Node.js (v18 or higher)
- Google Cloud Project with Sheets API enabled
- WhatsApp account
- WSL2/Linux environment (for browser automation)

## 🔧 Installation & Setup

### 1. Clone the Repository
```bash
git clone https://github.com/yusufdjuanda/whatsapp-financial-bot.git
cd whatsapp-financial-bot
npm install
```

### 2. Google Sheets Setup
1. Create a [Google Cloud Project](https://console.cloud.google.com/)
2. Enable Google Sheets API
3. Create a service account and download JSON credentials
4. Share your Google Sheets with the service account email

### 3. Environment Configuration
Create a `.env` file:
```env
# Google Sheets Configuration
GOOGLE_SHEETS_CREDENTIALS={"type":"service_account","project_id":"your-project",...}
SPREADSHEET_ID=your-spreadsheet-id

# WhatsApp Configuration
OWNER_NUMBER=your-whatsapp-number # Use national code in the beginning without "+", e.g., 6281234567
GROUP_NAME="Your Group Name"
```

### 4. WhatsApp Setup
1. Create a WhatsApp group with the name specified in `GROUP_NAME`
2. Add your bot's WhatsApp number to the group
3. Run the bot and scan the QR code

## 💻 Usage

### Message Formats
- **Simple**: `food 5000`
- **Transport**: `transport 1500`
- **Shopping**: `shopping 25000`
- **Income**: `income 100000`


## 🚀 Running the Bot

```bash
npm start
# or
node bot.js
```

## 📊 Data Structure

Transactions are automatically saved to Google Sheets with the following columns:
- Date
- Category
- Amount
- Type (expense/income)
- Source
- Original Message

## 🔒 Security Considerations

- Never commit your `.env` file or credentials
- Use environment variables for sensitive data
- Monitor for any WhatsApp policy changes


## 🤝 Contributing

This is a personal project, but suggestions and improvements are welcome through issues and pull requests.

