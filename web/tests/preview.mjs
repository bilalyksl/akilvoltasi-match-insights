import { chromium, expect } from '@playwright/test'
import assert from 'node:assert/strict'
import { preview } from 'vite'

const server = await preview({ configLoader:'runner',preview:{host:'127.0.0.1',port:0} })
const base = 'http://127.0.0.1:' + server.httpServer.address().port
const browser = await chromium.launch({ headless:true, ...(process.env.BROWSER_CHANNEL && {channel:process.env.BROWSER_CHANNEL}) })
try {
  const context = await browser.newContext({locale:'tr-TR', viewport:{width:390,height:844}})
  const external = new Set()
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== base) {
      external.add(url.hostname)
      return route.abort()
    }
    if (route.request().method() !== 'GET' || url.pathname.startsWith('/api/')) return route.abort()
    return route.continue()
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  const response = await page.goto(base + '/')
  assert.equal(response.status(),200)
  const lang = page.locator('#av-language')
  await expect(lang).toHaveValue('en')
  await expect(page.locator('html')).toHaveAttribute('lang','en')
  await expect(page.locator('#trial-question')).toHaveText('How many hearts does an octopus have?')
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href','/manifest-en.webmanifest')
  const quiz = page.locator('#dene')
  await quiz.locator('[role="group"] button').nth(2).click()
  await expect(quiz.getByText('Correct answer!',{exact:true})).toBeVisible()
  await lang.selectOption('tr')
  await expect(page.locator('#trial-question')).toHaveText('Bir ahtapotun kaç kalbi vardır?')
  await expect(quiz.getByRole('progressbar')).toHaveAttribute('aria-valuenow','1')
  await page.reload()
  await expect(lang).toHaveValue('tr')
  await lang.selectOption('en')
  await page.reload()
  await expect(lang).toHaveValue('en')
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
  for (const [i,answer] of [2,3,0].entries()) {
    await quiz.locator('[role="group"] button').nth(answer).click()
    await quiz.getByRole('button',{name:i===2?'View my result':'Next question'}).click()
  }
  await expect(quiz.getByRole('button',{name:'Open practice gift box'})).toBeVisible()
  await quiz.getByRole('button',{name:'Open practice gift box'}).click()
  await expect(quiz.getByRole('button',{name:'Try another box'})).toBeVisible()
  assert.deepEqual(errors,[])
  assert.deepEqual([...external],[])
  console.log('PASS', base,'Turkish browser, first visit in English, two-way preference persistence, quiz, gift box, mobile width and page errors')
} finally {
  await browser.close()
  await server?.close()
}
