// The dev build gets its own app id, so it installs next to the preview/release APK instead of replacing it.
module.exports = ({ config }) =>
  process.env.APP_VARIANT === 'development'
    ? { ...config, name: 'Overhang Dev', android: { ...config.android, package: `${config.android.package}.dev` } }
    : config
