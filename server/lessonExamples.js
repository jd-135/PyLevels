export const examples={
 'Variables':'name = "Ada"\nscore = 42\nprint(name, score)',
 'Operators':'a, b = 9, 4\nprint(a // b, a % b)  # 2 1',
 'Conditional Statements':'n = 7\nif n > 0:\n    print("Positive")\nelif n < 0:\n    print("Negative")\nelse:\n    print("Zero")',
 'Looping Statements':'total = 0\nfor i in range(1, 5):\n    total += i\nprint(total)  # 10',
 'Break and Continue':'for n in range(6):\n    if n == 4: break\n    if n % 2 == 0: continue\n    print(n)  # 1, 3',
 'Tuples':'point = (3, 5)\nx, y = point\nprint(x + y)  # 8',
 'Sets':'a = {1, 2, 3}\nb = {2, 4}\nprint(a & b)  # {2}',
 'Dictionaries':'counts = {}\nfor ch in "aba":\n    counts[ch] = counts.get(ch, 0) + 1\nprint(counts)',
 'String manipulation':'words = "hello world".split()\nprint(" ".join(words[::-1]))  # world hello',
 'Defining and calling functions':'def square(n):\n    return n * n\nprint(square(4))  # 16',
 'Parameters and return values':'def add(a, b=0):\n    return a + b\nprint(add(3, 4))  # 7',
 'Recursion':'def factorial(n):\n    return 1 if n <= 1 else n * factorial(n - 1)\nprint(factorial(4))  # 24',
 'Classes and objects':'class Counter:\n    def __init__(self):\n        self.count = 0\nc = Counter()\nprint(c.count)',
 'Inheritance and polymorphism':'class Animal:\n    def sound(self): return "?"\nclass Cat(Animal):\n    def sound(self): return "meow"\nprint(Cat().sound())',
 'Basic class methods':'class Student:\n    count = 0\n    @classmethod\n    def total(cls): return cls.count\nprint(Student.total())',
 'Encapsulation':'class Wallet:\n    def __init__(self): self.__balance = 0\n    def deposit(self, n):\n        if n > 0: self.__balance += n\n    def balance(self): return self.__balance',
 'Exception handling with try-except':'try:\n    print(int("abc"))\nexcept ValueError:\n    print("Invalid")',
 'Handling specific exceptions':'try:\n    print(10 / 0)\nexcept ZeroDivisionError:\n    print("Cannot divide by zero")',
 'Raising exceptions':'def validate(n):\n    if n < 0: raise ValueError("Negative")\n    return n\nprint(validate(4))'
};

