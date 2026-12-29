const descriptions={
 'Variables':'A variable binds a name to a value. Use = for assignment and descriptive names for readable programs.',
 'Operators':'Arithmetic operators include +, -, *, /, // and %. Comparison operators produce Boolean values.',
 'Conditional Statements':'Use if, elif and else to choose a branch. Indentation groups the statements in each branch.',
 'Looping Statements':'A for loop visits each item in an iterable. A while loop repeats while its condition is true.',
 'Break and Continue':'Use break to leave a loop early and continue to skip to the next iteration.',
 'Tuples':'A tuple is an ordered, immutable collection. Index from zero or unpack its values into names.',
 'Sets':'A set stores unique elements. Use & for intersection and | for union.',
 'Dictionaries':'A dictionary maps keys to values. Use get(key, default) to handle missing keys.',
 'String manipulation':'Strings support slicing, split, join and other methods. Their contents are immutable.',
 'Defining and calling functions':'Define a function with def, then call it using its name and parentheses.',
 'Parameters and return values':'Parameters receive arguments from callers. The return statement sends a value back to the caller.',
 'Recursion':'A recursive function calls itself on a smaller problem. Include a base case to stop the calls.',
 'Classes and objects':'A class defines behavior and data. Calling the class creates an instance, and __init__ initializes it.',
 'Inheritance and polymorphism':'A subclass can extend a base class and override methods. Calls use the implementation of the actual object.',
 'Basic class methods':'Instance methods receive self. Class methods use @classmethod and receive the class as their first argument.',
 'Encapsulation':'Keep state behind methods to maintain invariants. Double-leading underscores trigger name mangling.',
 'Exception handling with try-except':'Place code that may fail inside try and handle expected errors in except.',
 'Handling specific exceptions':'Catch specific types such as ValueError, IndexError and ZeroDivisionError to handle failures precisely.',
 'Raising exceptions':'Use raise ValueError(message) when an input violates a rule. Callers can catch the exception.'
};
export function lessonDescription(topic){return descriptions[topic]||topic}

