module.exports = async ({ snap, run, sleep }) => {
  await sleep(2500);
  await snap('grove');
};
