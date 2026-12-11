import { expect, test } from '@playwright/test'
import { PNG } from 'pngjs'
import { orbitFor } from '../src/data/orbits'
import { equatorialToMap } from '../src/data/coordinates'

test('coordinate rotation and JPL orbit geometry preserve physical distances', () => {
  expect(Math.hypot(...equatorialToMap(2, 3, 5))).toBeCloseTo(Math.hypot(2, 3, 5), 6)
  const mercury = orbitFor('solar-mercury', 0.240846)
  expect(Math.hypot(...mercury.path[0])).toBeCloseTo(mercury.a * (1 - mercury.e), 7)
  expect(Math.hypot(...mercury.path[90])).toBeCloseTo(mercury.a * (1 + mercury.e), 7)
  expect(mercury.at(2451545 + 0.240846 * 365.25)).toEqual(expect.arrayContaining(
    mercury.at(2451545).map(component => expect.closeTo(component, 10)),
  ))
  expect(orbitFor('solar-eris', 559).inclination).toBeGreaterThan(43)
})

const destinations = [
  { name: 'Andromeda', start: 'Andromeda nucleus', term: 'NGC 206', landmark: 'NGC 206', object: 'stellar association' },
  { name: 'Triangulum', start: 'Triangulum center', term: 'NGC 604', landmark: 'NGC 604', object: 'nebula' },
  { name: 'Whirlpool', start: 'Whirlpool nucleus', term: 'NGC 5195', landmark: 'NGC 5195', object: 'companion galaxy' },
]

test('all galaxy tabs have working 3D scenes, search, source imagery and independent tours', async ({ page }, info) => {
  test.setTimeout(100_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  await page.goto('/')
  const chooser = page.getByRole('navigation', { name: 'Choose a galaxy' })
  const inspector = page.getByRole('complementary', { name: 'Object inspector' })
  const search = page.getByRole('textbox')
  for (const { name, start, term, landmark, object } of destinations) {
    const tab = chooser.getByRole('button', { name, exact: true })
    await tab.click()
    await expect(tab).toHaveAttribute('aria-pressed', 'true')
    const stage = page.getByRole('region', { name: `Interactive map of ${name}` })
    await expect(stage.locator('canvas')).toBeVisible()
    await expect(inspector.getByRole('heading', { name: start })).toBeVisible()
    const photo = inspector.locator('img')
    await expect.poll(() => photo.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(400)
    await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'View from Earth' }).click()
    await page.getByRole('button', { name: 'Face-on galaxy view' }).click()
    await page.getByRole('button', { name: 'Reset galaxy view' }).click()
    await stage.scrollIntoViewIfNeeded()
    const frame = await stage.locator('canvas').screenshot({ path: info.outputPath(`${name.toLowerCase()}-disk.png`) })
    const png = PNG.sync.read(frame)
    let lit = 0
    for (let pixel = 0; pixel < png.data.length; pixel += 4) {
      if (png.data[pixel] + png.data[pixel + 1] + png.data[pixel + 2] > 205) lit++
    }
    expect(lit).toBeGreaterThan(250)
    await search.fill(term)
    await page.getByRole('button', { name: `${landmark} ${object}`, exact: true }).click()
    await expect(inspector.getByRole('heading', { name: landmark })).toBeVisible()
    await expect(inspector.getByRole('link', { name: /NASA/ }).first()).toBeVisible()
    await stage.getByRole('button', { name: 'Return' }).click()
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    await expect(inspector.getByRole('heading', { name: start })).toBeVisible()
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await expect(page.getByText(/Tour stop 2 of/)).toBeVisible()
  }
  await chooser.getByRole('button', { name: 'Milky Way', exact: true }).click()
  await expect(inspector.getByRole('heading', { name: 'The Sun' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Simulation time scale' })).toBeVisible()
  expect(errors).toEqual([])
})

test('dragging does not pick a landmark, but tapping the same position does', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'Desktop pointer gesture')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Andromeda', exact: true }).click()
  const stage = page.getByRole('region', { name: 'Interactive map of Andromeda' })
  const inspector = page.getByRole('complementary', { name: 'Object inspector' })
  await expect(stage.getByText('View radius: 285,000 light-years')).toBeVisible()
  await page.getByRole('navigation', { name: 'Clickable landmarks' }).getByRole('button', { name: 'Messier 32' }).click()
  await page.getByRole('button', { name: 'Reset galaxy view' }).click()
  const box = await stage.locator('canvas').boundingBox()
  if (!box) throw new Error('Andromeda canvas has no measured bounds')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x + 35, y)
  await page.mouse.down()
  await page.mouse.move(x, y, { steps: 6 })
  await page.mouse.up()
  await expect(inspector.getByRole('heading', { name: 'Messier 32' })).toBeVisible()
  await page.getByRole('button', { name: 'Reset galaxy view' }).click()
  await expect(stage.getByText('View radius: 285,000 light-years')).toBeVisible()
  await page.mouse.click(x, y)
  await expect(inspector.getByRole('heading', { name: 'Andromeda nucleus' })).toBeVisible()
})

test('exoplanet host zoom shows the AU model and returns to the catalog frame', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'Host frame is exercised once on desktop')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('textbox').fill('Proxima Cen b')
  await page.getByRole('button', { name: 'Proxima Cen b exoplanet', exact: true }).click()
  await expect(page.getByText('Heliocentric catalog positions')).toBeVisible()
  await page.getByRole('button', { name: 'View host system' }).click()
  await expect(page.getByText('Circular orbit model · illustrative phases')).toBeVisible()
  await expect(page.locator('.map-scale')).toContainText('AU')
  await page.getByRole('button', { name: 'Return' }).click()
  await expect(page.getByText('Heliocentric catalog positions')).toBeVisible()
})
