// Course registry (teams ME and PL). Each course is a data module; the shell renders any course from it.
import loci from './loci.js';

export const COURSES = [loci];
export const courseById = id => COURSES.find(c => c.id === id) || null;
