const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const context = await browser.createContext({
    viewport: { width: 1024, height: 768 },
    deviceScaleFactor: 1,
  });

  const page = await context.newPage();
  
  // Wait for app to load
  console.log('Loading http://localhost:3000...');
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
  
  // Take desktop screenshot
  await page.screenshot({ path: '/tmp/lastminute-desktop.png' });
  console.log('✓ Desktop screenshot saved: /tmp/lastminute-desktop.png');
  
  // Switch to mobile view
  await context.close();
  
  const mobileContext = await browser.createContext({
    viewport: { width: 375, height: 812 },
    deviceScaleFactor: 2,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_6 like Mac OS X)'
  });
  
  const mobilePage = await mobileContext.newPage();
  console.log('Loading mobile view...');
  await mobilePage.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
  
  // Take mobile screenshot
  await mobilePage.screenshot({ path: '/tmp/lastminute-mobile.png' });
  console.log('✓ Mobile screenshot saved: /tmp/lastminute-mobile.png');
  
  await mobileContext.close();
  await browser.close();
  
  console.log('\nDone! Open screenshots to review design.');
})();
