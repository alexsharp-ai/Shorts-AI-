# Shorts AI Studio

An AI-powered short video creation platform that generates character-consistent anime-style images for storytelling and video production.

## Features

- **AI Story Generation**: Create engaging short video narratives with AI assistance
- **Character-Consistent Images**: Generate anime-style images with consistent character appearance across scenes
- **Multiple AI Providers**: Support for OpenAI and Gemini image generation models
- **Manual Generation Control**: Step-by-step manual control over asset generation
- **Modern Web Interface**: Built with React and TypeScript for a smooth user experience

## Tech Stack

### Backend
- Node.js with Express
- TypeScript
- OpenAI API integration
- Gemini API integration
- Real-time WebSocket support

### Frontend
- React with TypeScript
- Vite for fast development
- Tailwind CSS for styling
- Modern component architecture

## Getting Started

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn
- OpenAI API key (optional)
- Gemini API key (optional)

### Installation

1. Clone the repository:
```bash
git clone https://github.com/alexsharp-ai/Shorts-AI-.git
cd Shorts-AI-
```

2. Install dependencies:
```bash
npm install
cd backend && npm install
cd ../frontend && npm install
```

3. Set up environment variables:
```bash
# In the root directory, create a .env file with:
IMAGE_PROVIDER=openai  # or 'gemini'
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_IMAGE_MODEL=gpt-image-1
OPENAI_IMAGE_SIZE=1024x1536
GEMINI_API_KEY=your_gemini_api_key_here
```

### Running the Application

1. Start the backend server:
```bash
cd backend
npm run dev
```

2. Start the frontend development server:
```bash
cd frontend
npm run dev
```

3. Open your browser and navigate to `http://localhost:5174`

## Usage

1. **Create a Story**: Input your story concept or let AI generate one
2. **Generate Storyboard**: AI creates scene descriptions with character details
3. **Manual Generation**: Use individual "Generate" buttons for each scene
4. **Character Consistency**: The system maintains character appearance across all scenes
5. **Export & Share**: Download your generated assets or create videos

## API Configuration

### OpenAI Setup
- Requires organization verification for `gpt-image-1` model
- Supported image sizes: `1024x1024`, `1024x1536`, `1536x1024`

### Gemini Setup
- Uses Gemini 2.5 Flash Image Preview model
- Supports various image generation styles

## Development

The project uses a monorepo structure with separate backend and frontend applications:

```
├── backend/          # Express.js API server
├── frontend/         # React application
├── package.json      # Root package configuration
└── .env             # Environment variables
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is open source and available under the [MIT License](LICENSE).

## Support

For issues and questions, please create an issue on GitHub or contact the development team.
