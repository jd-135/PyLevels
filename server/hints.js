const hints={
 1:'Identify the conditions and their boundary values before writing the branches. Check what should happen when values are equal.',
 2:'Walk through a small input by hand and track the variables that must change on each loop iteration.',
 3:'Choose a set for uniqueness or a dictionary for counts. Check whether the order of values affects the result.',
 4:'Define what your function returns for a small input. For recursion, identify a base case and a smaller subproblem.',
 5:'Identify the state the object must protect, then decide which methods change that state and which return a result.',
 6:'List the possible errors separately, then handle the specific exception for each invalid input or operation.'
};
export function hintForLevel(level){return hints[level]||'Work through a small example and consider boundary cases before coding.'}
