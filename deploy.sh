#!/bin/bash

# 🚀 LastMinute App - Quick Production Deployment Script
# Usage: ./deploy.sh [vercel|docker|server]

set -e

echo "╔═══════════════════════════════════════════════════════════╗"
echo "║   LastMinute App - Production Deployment Script           ║"
echo "║   Status: Ready for Production                            ║"
echo "╚═══════════════════════════════════════════════════════════╝"
echo ""

DEPLOY_MODE=${1:-vercel}

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_step() {
  echo -e "${BLUE}→${NC} $1"
}

print_success() {
  echo -e "${GREEN}✓${NC} $1"
}

print_error() {
  echo -e "${RED}✗${NC} $1"
}

print_warning() {
  echo -e "${YELLOW}⚠${NC} $1"
}

# Pre-deployment checks
print_step "Running pre-deployment checks..."

if ! command -v npm &> /dev/null; then
  print_error "Node.js/npm not installed"
  exit 1
fi
print_success "Node.js/npm found"

if [ ! -f "package.json" ]; then
  print_error "Not in project root (package.json not found)"
  exit 1
fi
print_success "In correct directory"

if [ ! -f ".env.local" ]; then
  print_warning "No .env.local found - copy from .env.example"
  cp .env.example .env.local
  echo "   Created .env.local - please update with production values"
fi
print_success "Environment file ready"

# Install dependencies
print_step "Installing dependencies..."
npm ci
print_success "Dependencies installed"

# Run build
print_step "Building production application..."
npm run build
print_success "Production build completed"

# Deployment based on mode
case $DEPLOY_MODE in
  vercel)
    print_step "Deploying to Vercel..."
    
    if ! command -v vercel &> /dev/null; then
      print_step "Installing Vercel CLI..."
      npm install -g vercel
    fi
    
    echo ""
    echo "Choose deployment option:"
    echo "1) Deploy to production (--prod)"
    echo "2) Deploy preview"
    echo "3) Link to GitHub (auto-deploy on push)"
    read -p "Enter choice (1-3): " choice
    
    case $choice in
      1)
        vercel --prod
        print_success "✅ Deployed to Vercel (Production)"
        echo "   Visit: https://your-domain.vercel.app"
        ;;
      2)
        vercel
        print_success "✅ Deployed to Vercel (Preview)"
        ;;
      3)
        vercel link
        print_success "✅ Linked to GitHub - auto-deploy enabled"
        ;;
      *)
        print_error "Invalid choice"
        exit 1
        ;;
    esac
    ;;

  docker)
    print_step "Building Docker image..."
    
    if ! command -v docker &> /dev/null; then
      print_error "Docker not installed"
      echo "   Install from: https://www.docker.com/products/docker-desktop"
      exit 1
    fi
    
    # Check if Dockerfile exists
    if [ ! -f "Dockerfile" ]; then
      print_step "Creating Dockerfile..."
      cat > Dockerfile << 'EOF'
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY .next ./
COPY public ./public
COPY next.config.ts ./
COPY tsconfig.json ./
COPY package.json ./

EXPOSE 3000

ENV NODE_ENV=production
CMD ["npm", "start"]
EOF
      print_success "Dockerfile created"
    fi
    
    docker build -t lastminute-app:latest .
    print_success "Docker image built"
    
    echo ""
    echo "Docker commands:"
    echo "  Run locally:    docker run -p 3000:3000 --env-file .env.production.local lastminute-app:latest"
    echo "  Push to registry: docker tag lastminute-app:latest <registry>/lastminute-app:latest"
    echo "  Push:           docker push <registry>/lastminute-app:latest"
    echo ""
    print_success "✅ Docker image ready for deployment"
    ;;

  server)
    print_step "Preparing for Node.js server deployment..."
    
    if ! command -v pm2 &> /dev/null; then
      print_step "Installing PM2..."
      sudo npm install -g pm2
    fi
    
    print_step "Stopping previous instance..."
    pm2 stop lastminute 2>/dev/null || true
    
    print_step "Starting application with PM2..."
    pm2 start npm --name "lastminute" -- start
    
    print_step "Saving PM2 configuration..."
    pm2 save
    
    print_step "Setting up PM2 auto-start..."
    pm2 startup
    
    echo ""
    echo "Server deployment commands:"
    echo "  View logs:      pm2 logs lastminute"
    echo "  Monitor:        pm2 monit"
    echo "  Stop:           pm2 stop lastminute"
    echo "  Restart:        pm2 restart lastminute"
    echo "  Rollback:       git checkout <commit> && npm run build && pm2 restart lastminute"
    echo ""
    print_success "✅ Application deployed to Node.js server"
    echo "   Access: http://your-server-ip:3000"
    echo "   Setup Nginx reverse proxy for production"
    ;;

  *)
    print_error "Unknown deployment mode: $DEPLOY_MODE"
    echo ""
    echo "Usage: ./deploy.sh [vercel|docker|server]"
    echo ""
    echo "Examples:"
    echo "  ./deploy.sh vercel    - Deploy to Vercel (Recommended)"
    echo "  ./deploy.sh docker    - Build Docker image"
    echo "  ./deploy.sh server    - Deploy to Node.js server with PM2"
    exit 1
    ;;
esac

echo ""
echo "╔═══════════════════════════════════════════════════════════╗"
echo "║   ✅ Deployment Complete!                                 ║"
echo "╚═══════════════════════════════════════════════════════════╝"
echo ""
echo "Post-deployment checklist:"
echo "  □ Test application loads correctly"
echo "  □ Verify security headers present"
echo "  □ Test all core features"
echo "  □ Monitor application logs"
echo "  □ Check database connectivity"
echo "  □ Verify payment processing"
echo "  □ Test mobile responsiveness"
echo ""
echo "Documentation:"
echo "  → PRODUCTION_DEPLOYMENT_GUIDE.md - Complete deployment guide"
echo "  → PRODUCTION_STATUS_REPORT.md    - Current readiness status"
echo ""
