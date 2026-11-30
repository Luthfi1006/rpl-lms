export const apiResponse = {
  success(res, { data = null, message = 'Success', statusCode = 200, meta = null }) {
    const payload = {
      success: true,
      message,
      data,
    };
    if (meta) {
      payload.meta = meta;
    }
    return res.status(statusCode).json(payload);
  },

  error(res, { message = 'Internal Server Error', statusCode = 500, errors = null, code = null, data = null }) {
    const payload = {
      success: false,
      message,
    };
    if (code) {
      payload.code = code;
    }
    if (errors) {
      payload.errors = errors;
    }
    if (data !== null && data !== undefined) {
      payload.data = data;
    }
    return res.status(statusCode).json(payload);
  },
};