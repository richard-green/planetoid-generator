import { chromium } from "playwright";

const url = process.argv[2] ?? "http://localhost:5173";

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext({ viewport: null });
const page = await context.newPage();
await page.goto(url);
console.log(`Opened ${url} - close the browser window to exit.`);

browser.on("disconnected", () => process.exit(0));
