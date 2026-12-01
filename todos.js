const gay = (obj, length) =>
  Object.entries(obj)
    .filter(([key]) => key.length === length)
    .reduce((max, [key, value]) => (value > max.value ? { key, value } : max), {
      key: undefined,
      value: -Infinity,
    });

const data = {
  1: 123,
  6: 456,
  7: 456,
  16: 999,
  26: 888,
  105: 777,
};

gay(data, 0); // '6'
gay(data, 2); // '16'
gay(data, 3); // '105'
