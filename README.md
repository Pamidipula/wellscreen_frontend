# wellscreen_frontend

Clinic dashboard for BPS WellScreen. React and Vite. Staff and members sign in to the Frappe Healthcare site and use appointments, the health passport, pharmacy, lab, and video visits.

```
npm install
npm run dev
```

Set `VITE_FRAPPE_URL` in `.env`. See `.env.example`. Do not commit `.env`.

Production build:

```
npm run build
```

The live site serves `dist/` at the domain root.
