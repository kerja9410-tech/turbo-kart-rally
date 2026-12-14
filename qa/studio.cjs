module.exports = async ({ p, snap, run }) => {
  await p.keyboard.press('KeyT');
  await snap('panel');
  for (const c of ['Support', 'Sabotage', 'Special Cinematic']) {
    await p.getByRole('button', { name: c, exact: true }).click();
    console.log(c, await p.locator('.event').count());
  }
  await p.click('#stress');
  await p.click('#clear');
  await p.keyboard.press('KeyT');
};
