module.exports = (err, req, res, next) => {
  console.error(err);
  const body = { error: err.message };
  if (err.field) body.field = err.field;
  res.status(err.status || 500).json(body);
};