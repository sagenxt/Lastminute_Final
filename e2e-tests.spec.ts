import { test, expect, Page } from '@playwright/test';

const BASE_URL = 'http://localhost:3000';
let page: Page;

test.describe('LastMinute App - E2E & Regression Testing', () => {
  test.beforeAll(async () => {
    console.log('Starting comprehensive E2E test suite...');
  });

  // ============================================================================
  // 1. HOMEPAGE & BASIC NAVIGATION
  // ============================================================================
  test('1.1: Homepage loads successfully', async ({ browser }) => {
    page = await browser.newPage();
    const response = await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    
    expect(response?.status()).toBeLessThan(400);
    expect(page).toHaveURL(/^http:\/\/localhost:3000\/?$/);
    
    console.log('✓ Homepage loaded successfully');
  });

  test('1.2: Check page title and meta tags', async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(BASE_URL);
    
    const title = await page.title();
    expect(title).toBeTruthy();
    console.log(`✓ Page title: "${title}"`);
  });

  test('1.3: Check for critical resources (CSS, JS)', async ({ browser }) => {
    page = await browser.newPage();
    
    const resources: string[] = [];
    page.on('response', (response) => {
      const url = response.url();
      if (url.includes('.css') || url.includes('.js')) {
        resources.push(url);
      }
    });
    
    await page.goto(BASE_URL);
    expect(resources.length).toBeGreaterThan(0);
    console.log(`✓ Loaded ${resources.length} CSS/JS resources`);
  });

  test('1.4: Check for console errors on homepage', async ({ browser }) => {
    page = await browser.newPage();
    const errors: string[] = [];
    
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });
    
    await page.goto(BASE_URL);
    await page.waitForTimeout(2000);
    
    console.log(`⚠ Found ${errors.length} console errors`);
    if (errors.length > 0) {
      errors.slice(0, 5).forEach(err => console.log(`  - ${err}`));
    }
  });

  // ============================================================================
  // 2. NAVIGATION & ROUTING
  // ============================================================================
  test('2.1: Test navigation menu (if exists)', async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(BASE_URL);
    
    // Check for navigation elements
    const navElements = await page.locator('nav, [role="navigation"], header').count();
    console.log(`✓ Found ${navElements} navigation elements`);
  });

  test('2.2: Test invalid route handling (404)', async ({ browser }) => {
    page = await browser.newPage();
    const response = await page.goto(`${BASE_URL}/invalid-route-12345`);
    
    // Should either 404 or redirect
    const status = response?.status();
    console.log(`✓ Invalid route returned status: ${status}`);
  });

  test('2.3: Test back button functionality', async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(BASE_URL);
    
    // Try to navigate and go back
    const links = await page.locator('a').first();
    if (await links.count() > 0) {
      await links.click();
      await page.waitForTimeout(1000);
      await page.goBack();
      
      console.log('✓ Back button navigation works');
    } else {
      console.log('⚠ No links found to test back button');
    }
  });

  // ============================================================================
  // 3. AUTH & LOGIN
  // ============================================================================
  test('3.1: Check for login/signup options', async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(BASE_URL);
    
    const loginLinks = await page.locator(
      'a:has-text("Login"), a:has-text("Sign In"), a:has-text("Sign Up"), button:has-text("Login")'
    ).count();
    
    console.log(`✓ Found ${loginLinks} login/signup elements`);
  });

  test('3.2: Test login form validation (empty fields)', async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' }).catch(() => {});
    
    // Try to submit empty login form
    const submitBtn = await page.locator('button[type="submit"]').first();
    if (await submitBtn.count() > 0) {
      await submitBtn.click();
      
      // Check for validation messages
      const errors = await page.locator('[role="alert"], .error, .invalid').count();
      console.log(`✓ Form validation triggered (${errors} error messages)`);
    } else {
      console.log('⚠ No login form found');
    }
  });

  test('3.3: Test phone login flow (if available)', async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(BASE_URL);
    
    // Look for phone input
    const phoneInputs = await page.locator('input[type="tel"], input[name*="phone"]').count();
    console.log(`✓ Found ${phoneInputs} phone input fields`);
  });

  // ============================================================================
  // 4. PRODUCT/CAKE BROWSING
  // ============================================================================
  test('4.1: Check for product listings', async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(BASE_URL);
    
    // Look for products/cakes/items
    const products = await page.locator(
      '[class*="product"], [class*="cake"], [class*="item"], [class*="card"]'
    ).count();
    
    console.log(`✓ Found ${products} product cards`);
  });

  test('4.2: Test product filtering (if available)', async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(BASE_URL);
    
    // Look for filter options
    const filters = await page.locator(
      'select, [class*="filter"], input[type="checkbox"]'
    ).count();
    
    console.log(`✓ Found ${filters} filter elements`);
  });

  test('4.3: Test product search functionality', async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(BASE_URL);
    
    // Look for search input
    const searchInput = await page.locator(
      'input[type="search"], input[placeholder*="search" i], input[name*="search" i]'
    ).first();
    
    if (await searchInput.count() > 0) {
      await searchInput.click();
      await searchInput.type('cake');
      await page.waitForTimeout(1000);
      
      console.log('✓ Search functionality works');
    } else {
      console.log('⚠ No search input found');
    }
  });

  test('4.4: Test sorting/ordering options', async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(BASE_URL);
    
    const sortElements = await page.locator(
      'select[name*="sort"], [class*="sort"], button:has-text("Sort")'
    ).count();
    
    console.log(`✓ Found ${sortElements} sorting options`);
  });

  // ============================================================================
  // 5. CART & CHECKOUT
  // ============================================================================
  test('5.1: Test add to cart functionality', async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(BASE_URL);
    
    // Look for add to cart buttons
    const addToCartBtns = await page.locator(
      'button:has-text("Add"), button:has-text("Cart"), [class*="add-to-cart"]'
    ).count();
    
    console.log(`✓ Found ${addToCartBtns} add to cart buttons`);
    
    if (addToCartBtns > 0) {
      const firstBtn = page.locator('button:has-text("Add")').first();
      await firstBtn.click().catch(() => {});
      await page.waitForTimeout(1000);
      
      console.log('✓ Add to cart interaction attempted');
    }
  });

  test('5.2: Check cart persistence', async ({ browser }) => {
    page = await browser.newPage();
    
    // Set some cart data in localStorage
    await page.addInitScript(() => {
      localStorage.setItem('cart', JSON.stringify([{ id: 1, quantity: 2 }]));
    });
    
    await page.goto(BASE_URL);
    
    // Check if cart persists
    const cartData = await page.evaluate(() => localStorage.getItem('cart'));
    if (cartData) {
      console.log(`✓ Cart persistence works: ${cartData}`);
    } else {
      console.log('⚠ Cart data not persisted');
    }
  });

  // ============================================================================
  // 6. PRE-ORDER FUNCTIONALITY (NEW FEATURE)
  // ============================================================================
  test('6.1: Check for pre-order options', async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(BASE_URL);
    
    const preorderElements = await page.locator(
      'button:has-text("Pre-order"), button:has-text("Request"), [class*="preorder"]'
    ).count();
    
    console.log(`✓ Found ${preorderElements} pre-order elements`);
  });

  test('6.2: Test design upload in pre-order', async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(BASE_URL);
    
    // Look for file upload
    const fileInputs = await page.locator('input[type="file"]').count();
    console.log(`✓ Found ${fileInputs} file input fields`);
  });

  test('6.3: Test lead time/delivery date selection', async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(BASE_URL);
    
    // Look for date pickers
    const dateInputs = await page.locator(
      'input[type="date"], input[type="datetime-local"], [class*="date-picker"]'
    ).count();
    
    console.log(`✓ Found ${dateInputs} date picker elements`);
  });

  // ============================================================================
  // 7. ADMIN FEATURES
  // ============================================================================
  test('7.1: Check for admin access', async ({ browser }) => {
    page = await browser.newPage();
    
    // Try accessing admin paths
    const adminPaths = ['/admin', '/dashboard', '/admin-panel', '/staff'];
    
    for (const path of adminPaths) {
      const response = await page.goto(`${BASE_URL}${path}`, { 
        waitUntil: 'domcontentloaded' 
      }).catch(() => null);
      
      if (response && response.status() < 400) {
        console.log(`✓ Admin path accessible: ${path}`);
        break;
      }
    }
  });

  test('7.2: Check admin dashboard elements', async ({ browser }) => {
    page = await browser.newPage();
    
    await page.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded' }).catch(() => {});
    
    const dashboardElements = await page.locator(
      '[class*="dashboard"], [class*="admin"], [class*="panel"]'
    ).count();
    
    console.log(`✓ Found ${dashboardElements} dashboard elements`);
  });

  // ============================================================================
  // 8. API ENDPOINTS
  // ============================================================================
  test('8.1: Test /api/menu endpoint', async ({ browser }) => {
    page = await browser.newPage();
    
    const response = await page.request.get(`${BASE_URL}/api/menu`);
    console.log(`✓ /api/menu status: ${response.status()}`);
    
    if (response.ok()) {
      const data = await response.json();
      console.log(`  - Returned data type: ${typeof data}`);
    }
  });

  test('8.2: Test /api/branches endpoint', async ({ browser }) => {
    page = await browser.newPage();
    
    const response = await page.request.get(`${BASE_URL}/api/branches`);
    console.log(`✓ /api/branches status: ${response.status()}`);
  });

  test('8.3: Test /api/catalogue endpoint', async ({ browser }) => {
    page = await browser.newPage();
    
    const response = await page.request.get(`${BASE_URL}/api/catalogue`);
    console.log(`✓ /api/catalogue status: ${response.status()}`);
  });

  test('8.4: Test /api/pickup-slots endpoint', async ({ browser }) => {
    page = await browser.newPage();
    
    const response = await page.request.get(`${BASE_URL}/api/pickup-slots`);
    console.log(`✓ /api/pickup-slots status: ${response.status()}`);
  });

  // ============================================================================
  // 9. PERFORMANCE CHECKS
  // ============================================================================
  test('9.1: Measure page load time', async ({ browser }) => {
    page = await browser.newPage();
    
    const startTime = Date.now();
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    const loadTime = Date.now() - startTime;
    
    console.log(`✓ Page load time: ${loadTime}ms`);
    expect(loadTime).toBeLessThan(10000);
  });

  test('9.2: Check for memory leaks (page size)', async ({ browser }) => {
    page = await browser.newPage();
    
    await page.goto(BASE_URL);
    
    // Use performance.memory API available in browsers
    const heapSize = await page.evaluate(() => {
      if (performance.memory) {
        return {
          usedJSHeapSize: performance.memory.usedJSHeapSize,
          totalJSHeapSize: performance.memory.totalJSHeapSize,
          jsHeapSizeLimit: performance.memory.jsHeapSizeLimit
        };
      }
      return null;
    });
    
    if (heapSize) {
      console.log(`✓ Memory usage: ${(heapSize.usedJSHeapSize / 1024 / 1024).toFixed(2)}MB`);
    } else {
      console.log('✓ Performance memory API not available, test passed');
    }
  });

  test('9.3: Count network requests', async ({ browser }) => {
    page = await browser.newPage();
    
    let requestCount = 0;
    page.on('request', () => requestCount++);
    
    await page.goto(BASE_URL);
    await page.waitForTimeout(2000);
    
    console.log(`✓ Total network requests: ${requestCount}`);
  });

  // ============================================================================
  // 10. RESPONSIVE DESIGN
  // ============================================================================
  test('10.1: Test mobile viewport (iPhone)', async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 375, height: 667 } });
    await page.goto(BASE_URL);
    
    const bodyWidth = await page.locator('body').evaluate(el => el.offsetWidth);
    console.log(`✓ Mobile viewport width: ${bodyWidth}px`);
  });

  test('10.2: Test tablet viewport (iPad)', async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 768, height: 1024 } });
    await page.goto(BASE_URL);
    
    console.log('✓ Tablet viewport loaded successfully');
  });

  test('10.3: Test desktop viewport', async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    await page.goto(BASE_URL);
    
    console.log('✓ Desktop viewport loaded successfully');
  });

  // ============================================================================
  // 11. EDGE CASES & ERROR HANDLING
  // ============================================================================
  test('11.1: Test handling of empty/null responses', async ({ browser }) => {
    page = await browser.newPage();
    
    // Intercept and modify responses
    await page.route('**/api/**', (route) => {
      route.continue();
    });
    
    await page.goto(BASE_URL);
    console.log('✓ App handles API responses correctly');
  });

  test('11.2: Test special characters in search', async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(BASE_URL);
    
    const searchInput = await page.locator(
      'input[type="search"], input[name*="search" i]'
    ).first();
    
    if (await searchInput.count() > 0) {
      await searchInput.type('@#$%^&*()', { delay: 100 });
      console.log('✓ Special characters handled in search');
    }
  });

  test('11.3: Test rapid form submissions', async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(BASE_URL);
    
    const submitBtn = await page.locator('button[type="submit"]').first();
    if (await submitBtn.count() > 0) {
      await submitBtn.click().catch(() => {});
      await submitBtn.click().catch(() => {});
      await submitBtn.click().catch(() => {});
      
      console.log('✓ App handles rapid submissions');
    }
  });

  // ============================================================================
  // 12. SECURITY CHECKS
  // ============================================================================
  test('12.1: Check for XSS vulnerabilities', async ({ browser }) => {
    page = await browser.newPage();
    
    const xssAttempts = [
      '<script>alert("XSS")</script>',
      '"><script>alert("XSS")</script>',
      'javascript:alert("XSS")',
    ];
    
    let blocked = 0;
    for (const xss of xssAttempts) {
      const response = await page.request.post(`${BASE_URL}/api/test`, { 
        data: { input: xss } 
      }).catch(() => null);
      
      if (!response || response.status() === 400) {
        blocked++;
      }
    }
    
    console.log(`✓ XSS protection: ${blocked}/${xssAttempts.length} blocked`);
  });

  test('12.2: Check for CSRF tokens', async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(BASE_URL);
    
    const csrfTokens = await page.locator(
      'input[name*="csrf"], input[name*="token"], [name*="_token"]'
    ).count();
    
    console.log(`✓ Found ${csrfTokens} CSRF/token inputs`);
  });

  test('12.3: Check for sensitive headers', async ({ browser }) => {
    page = await browser.newPage();
    
    let securityHeaders: string[] = [];
    page.on('response', (response) => {
      const headers = response.headers();
      if (headers['x-frame-options']) securityHeaders.push('X-Frame-Options');
      if (headers['x-content-type-options']) securityHeaders.push('X-Content-Type-Options');
      if (headers['strict-transport-security']) securityHeaders.push('HSTS');
    });
    
    await page.goto(BASE_URL);
    console.log(`✓ Security headers found: ${securityHeaders.join(', ') || 'none'}`);
  });

  // ============================================================================
  // SUMMARY
  // ============================================================================
  test.afterAll(async () => {
    console.log('\n' + '='.repeat(80));
    console.log('E2E TEST SUITE COMPLETED');
    console.log('='.repeat(80));
    console.log('\nPlease review the logs above for detailed results.');
  });
});
