# Career Plan

Career Plan is a static educational guide for Indian students planning their path after Class 10. It groups higher-secondary streams, diploma and vocational routes, entrance exams, careers, and a short aptitude quiz into one browser-based experience, styled with the Microsoft Fluent 2 design system (light and dark themes).

## What’s inside

- Streams (home): Science (PCM, PCB, PCMB), Commerce, Arts / Humanities, Diploma, ITI / Vocational, and Paramedical routes, with a quick overview of everything in the guide.
- Courses: searchable course cards with filters for stream, duration, and entrance requirement, plus a live result count.
- Entrance exams: searchable entrance exams plus some government-job recruitment tests, with category and level filters; each exam shows who can apply, a link to its official website, and the courses and streams that use it.
- Careers: searchable careers with stream-group filters, qualification and entry-level salary ranges; each career shows the courses that lead to it.
- Quiz: a short stream suggestion quiz that runs entirely in the browser.
- FAQ and source notes for quick reference.
- Global search across streams, courses, exams and careers (press `/` or `Ctrl+K` on desktop).
- Every stream, course, exam and career opens in a shareable detail panel (for example `#course/btech` or `#exam/neet-ug`); the browser Back button closes it.

## Project files

- [index.html](index.html) - page structure, navigation, views, detail panel and the inline icon sprite
- [styles.css](styles.css) - Fluent 2 design tokens (light and dark), components and responsive layout
- [app.js](app.js) - hash routing, rendering, search and filters, detail panel, quiz logic, and theme switching
- [data.js](data.js) - streams, courses, exams, careers, quiz, and FAQ data (exams may add optional `site`, `eligibility` and `level`; careers may add an optional `desc`)
- [favicon.ico](favicon.ico) and [apple-touch-icon.png](apple-touch-icon.png) - site icons generated from the JNV Sitamarhi Alumni Association logo
- [og-image.png](og-image.png) - 1200×630 social preview banner used by the Open Graph and Twitter meta tags

## Run locally

Open [index.html](index.html) directly in a browser, or serve the folder with any static file server if you prefer.

## Notes

- The site is static and does not require a build step.
- Content should be verified against official sources before using it for admissions decisions.
