// Course "Method of loci" (team ME, task ME-5). A course is data: lessons with a practice game and a pass mark.
// Texts live in content/*.json → courses.loci (title, sub, lessons[].title/text). Adding a course = one file like this + texts.
export default {
  id: 'loci',
  pass: 60, // % accuracy needed to pass a lesson
  lessons: [
    { game: 'loci', lv: 1, rounds: 1 },
    { game: 'loci', lv: 3, rounds: 2 },
    { game: 'loci', lv: 8, rounds: 2 },
    { game: 'digits', lv: 7, rounds: 5 },
  ],
};
