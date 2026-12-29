import {lessonDescription} from './lessons.js';
import {examples as topicExamples} from './lessonExamples.js';
const topics=[
 ['Variables','Operators','Conditional Statements'],
 ['Looping Statements','Break and Continue'],
 ['Tuples','Sets','Dictionaries','String manipulation'],
 ['Defining and calling functions','Parameters and return values','Recursion'],
 ['Classes and objects','Inheritance and polymorphism','Basic class methods','Encapsulation'],
 ['Exception handling with try-except','Handling specific exceptions','Raising exceptions']
];
const examples=[
 ['x = 4\ny = 7\nprint(x + y)','# 11'],
 ['for i in range(3):\n    print(i)','# 0, 1, 2'],
 ['counts = {}\nfor ch in "aba":\n    counts[ch] = counts.get(ch, 0) + 1','# {"a": 2, "b": 1}'],
 ['def factorial(n):\n    return 1 if n <= 1 else n * factorial(n-1)\nprint(factorial(4))','# 24'],
 ['class Counter:\n    def __init__(self):\n        self.count = 0\n    def inc(self):\n        self.count += 1'],
 ['try:\n    n = int("abc")\nexcept ValueError:\n    print("Invalid")','# Invalid']
];
export const levels=topics.map((ts,i)=>({id:i+1,title:'Programming Python Level - '+(i+1),topics:ts,reward:150*(i+1),prerequisite:i||null,assessment:i===5?'Manual Grading':'Programming',max_attempts:2,minutes:30,lessons:ts.map(topic=>({title:topic,body:lessonDescription(topic),example:topicExamples[topic]||examples[i].join('\n')}))}));
const unused=0;



