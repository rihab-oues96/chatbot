// Which site this bundle is: the user chat site or the admin site. Set by the
// Vite mode (see vite.config.ts), never by anything the visitor controls.
export const IS_ADMIN_APP = import.meta.env.VITE_APP_TARGET === 'admin';

// Where the admin site lives, for the link shown to admins in the user site.
export const ADMIN_APP_URL: string = import.meta.env.VITE_ADMIN_APP_URL || 'http://admin.localhost:5174';
