/* =====================================================================================================
 *  THE SECRET QUESTIONS she must answer before the game lets her in.   ← edit this file
 *
 *  They live HERE (in the code) so they always work — on your PC, on your phone, and on any website you deploy to.
 *  (The old way, .env variables, silently skipped the lock whenever the .env file was missing on the server.)
 *
 *  · `q`  the question she sees
 *  · `a`  every answer you accept. Capital letters, punctuation and extra spaces are ignored,
 *         so "14 Feb 2023" also accepts "14 feb, 2023".  Put the different ways she might write it.
 *  · Add as many questions as you like (the lock asks them in order; a wrong answer starts again from question 1).
 *  · Delete every question → the lock is skipped.
 *  · If you set VITE_SEC_Q1 / VITE_SEC_A1 … in a .env file they REPLACE this list (see .env.example).
 *
 *  This is a love-lock, not bank security: the answers are inside the website's code.
 * ===================================================================================================== */
export const SECRET_QUESTIONS: { q: string; a: string[] }[] = [
  { q: 'The day I first came into your life — which date was it?  (e.g. 14 Feb 2023)',
    a: ['14 feb 2023', '14 february 2023', '14th feb 2023', '14th february 2023', 'feb 14 2023', 'february 14 2023', '14/02/2023', '14-02-2023', '14.02.2023', '14 02 2023', '14022023'] },
  // { q: 'What do I call you?', a: ['ishu', 'my ishu'] },
  // { q: 'Which is our favourite song?', a: ['song name', 'another way to write it'] },
];
