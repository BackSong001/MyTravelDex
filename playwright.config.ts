import {defineConfig,chromium} from '@playwright/test';
export default defineConfig({testDir:'frontend/e2e',testIgnore:['**/feedback.spec.ts','**/share-load.spec.ts','**/social-travel.spec.ts','**/moai-first-record.spec.ts'],workers:1,timeout:60000,use:{baseURL:'http://127.0.0.1:8082',viewport:{width:390,height:844},launchOptions:{executablePath:chromium.executablePath()}},reporter:'list'});
