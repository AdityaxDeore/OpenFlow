// Keep this form stable for active attempts. Bump the storage version when changing items.
type Item = [prompt: string, options: [string, string, string, string], answer: 0|1|2|3, explanation: string];
type Topic = { name: string; task: string; items: Item[] };
type Section = { name: string; minutes: number; track: string; topics: Topic[] };

export const sections: Section[] = [
  { name: "DSA concepts", minutes: 10, track: "dsa", topics: [
    { name: "Search and arrays", task: "Trace binary search on an even-length array and check a missing target.", items: [
      ["Which condition makes ordinary binary search valid on an array of numbers?", ["All values are distinct", "Values are sorted in a known order", "The length is even", "All values are positive"], 1, "Ordering lets a comparison rule out one side. Duplicates are allowed."],
      ["A search halves its candidate range from 64 to 32 to 16 and continues until one remains. How many halvings?", ["5", "7", "6", "32"], 2, "64 → 32 → 16 → 8 → 4 → 2 → 1 takes six steps."],
      ["An array has prefix sums P = [0, 4, 10, 13, 21], where P[k] sums the first k entries. What is the sum of indices 1 through 3 inclusive, using zero-based indexing?", ["17", "13", "21", "9"], 0, "Subtract the entry before the range using P[4] − P[1] = 21 − 4."],
    ] },
    { name: "Graph traversal", task: "Draw a cyclic graph and trace the BFS queue from one vertex.", items: [
      ["Which traversal finds minimum edge counts from one source in an unweighted graph?", ["Depth-first search", "Inorder traversal", "Postorder traversal", "Breadth-first search"], 3, "BFS discovers vertices in increasing distance layers."],
      ["In a BFS that marks vertices when enqueued, A connects to B and C. Both connect to D. Starting from A, how often is D enqueued?", ["Zero times", "Once", "Twice", "Four times"], 1, "The first discovery marks D, so the second path cannot enqueue D again."],
    ] },
  ] },
  { name: "Quantitative aptitude", minutes: 10, track: "aptitude", topics: [
    { name: "Percentages", task: "Solve two successive percentage changes using multipliers.", items: [
      ["A fee of ₹800 increases by 10% and then drops by 10%. What is the final fee?", ["₹800", "₹780", "₹792", "₹808"], 2, "800 × 1.1 × 0.9 = 792. The decrease uses the larger base."],
      ["A team closed 36 of 48 tickets. What percentage is still open?", ["25%", "33%", "75%", "12%"], 0, "12 remain open. Divide 12 by 48 and multiply by 100."],
      ["After a 20% discount a bag costs ₹960. What was its original price?", ["₹1,152", "₹1,100", "₹1,280", "₹1,200"], 3, "The sale price represents 80% of the original. 960 ÷ 0.8 = 1,200."],
    ] },
    { name: "Ratios and averages", task: "Practise a weighted average and one ratio split.", items: [
      ["Split 84 seats in the ratio 3 to 4. How many seats are in the larger share?", ["36", "48", "56", "42"], 1, "Each of seven parts has 12 seats. Four parts give 48."],
      ["Four scores average 16. A fifth score of 26 is added. What is the new average?", ["18", "20", "21", "19"], 0, "The combined total is 4 × 16 + 26 = 90. Divide by five."],
      ["Ten students average 60 marks and twenty others average 75. What is the combined mean?", ["65", "67.5", "70", "72.5"], 2, "Weight each mean by group size. (600 + 1,500) ÷ 30 = 70."],
    ] },
    { name: "Rates and work", task: "Convert times to hours and add individual work rates before solving.", items: [
      ["A cyclist covers 18 km in 45 minutes. What is the average speed in km/h?", ["13.5", "18", "22.5", "24"], 3, "45 minutes is 0.75 hours. 18 ÷ 0.75 = 24."],
      ["Two pumps fill a tank in 6 and 12 hours individually. At constant rates, how long do they take together?", ["3 hours", "4 hours", "9 hours", "5 hours"], 1, "Their combined hourly rate is 1/6 + 1/12 = 1/4 of a tank."],
      ["A 150 m train passes a pole in 10 seconds. At the same speed, how long to fully cross a 90 m bridge?", ["6 seconds", "10 seconds", "16 seconds", "24 seconds"], 2, "Speed is 15 m/s. The front travels 150 + 90 metres, taking 16 seconds."],
      ["Six identical machines produce 180 parts in five hours. How many parts can four produce in three hours at the same rate?", ["72", "90", "108", "120"], 0, "Each machine makes six parts per hour. Twelve machine-hours produce 72."],
    ] },
  ] },
  { name: "Logical reasoning", minutes: 5, track: "aptitude", topics: [
    { name: "Deduction", task: "Draw sets and test whether each conclusion must hold.", items: [
      ["Every tester is trained. Some interns are testers. What must follow?", ["Every intern is trained", "No intern is trained", "All testers are interns", "Some interns are trained"], 3, "The interns who are testers necessarily belong to the trained group."],
      ["If the build passes, a report is generated. No report was generated. Assuming the rule always holds, what follows?", ["The build passed", "The build did not pass", "The report was deleted", "The build was cancelled"], 1, "If passing guarantees a report, absence of a report rules out passing."],
      ["No blue card is numbered. Every pass is numbered. Which statement must be true?", ["No pass is blue", "All numbered cards are passes", "All blue cards are passes", "Some passes are blue"], 0, "A blue pass would have to be both numbered and unnumbered."],
    ] },
    { name: "Ordering", task: "Write each ordering rule as an arrow and check the resulting sequence.", items: [
      ["P must finish before Q. R must finish after Q. Which order is possible?", ["R P Q", "Q P R", "P Q R", "P R Q"], 2, "The constraints form the chain P before Q before R."],
      ["Four people stand in a line. L is second, M immediately follows L, and N is ahead of L. Who is last?", ["N", "L", "M", "The fourth person, O"], 3, "N, L and M occupy the first three positions in that order."],
    ] },
  ] },
  { name: "CS fundamentals", minutes: 10, track: "cs-fundamentals", topics: [
    { name: "Databases", task: "Trace a LEFT JOIN with unmatched rows and compare COUNT variants.", items: [
      ["Which join retains every row of the left table even without a matching right row?", ["INNER JOIN", "LEFT JOIN", "CROSS JOIN", "Self join with equality"], 1, "A left outer join fills missing right-side values with NULL."],
      ["A SQL column contains 4, NULL, 4 and 7. What does COUNT(column) return?", ["2", "4", "3", "7"], 2, "COUNT(column) excludes NULL but includes duplicate non-null values."],
      ["Which transaction property requires all changes to commit together or none to take effect?", ["Atomicity", "Isolation", "Durability", "Availability"], 0, "Atomicity makes the transaction a single unit of work."],
    ] },
    { name: "Operating systems", task: "Compare process and thread memory, then trace a round-robin schedule.", items: [
      ["Which resource is normally shared by threads in the same process?", ["Stack frames", "Program counter", "Register state", "Heap memory"], 3, "Threads share the process address space but have separate execution state."],
      ["Which scheduling algorithm cycles through ready processes using a time quantum?", ["First come, first served", "Round robin", "Shortest job first", "Non-preemptive priority"], 1, "Each ready process gets a turn bounded by the quantum."],
      ["A process requests a valid virtual page that is currently absent from RAM. What occurs?", ["A cache hit", "A deadlock", "A page fault", "A syntax error"], 2, "A page fault transfers control to the OS to handle the missing mapping."],
    ] },
    { name: "Networking", task: "Explain DNS lookup and contrast TCP with UDP.", items: [
      ["Which service resolves a host name to an IP address?", ["DNS", "DHCP", "SSH", "SMTP"], 0, "DNS address records map host names to IP addresses."],
      ["Which transport protocol provides a reliable, ordered byte stream?", ["UDP", "IP", "ICMP", "TCP"], 3, "TCP sequences bytes and retransmits lost data."],
    ] },
    { name: "Object-oriented programming", task: "Write a class with private state and override one method in a subclass.", items: [
      ["A class hides its balance and exposes deposit and withdraw methods to enforce rules. Which concept does this illustrate?", ["Recursion", "Encapsulation", "Overloading", "Memoization"], 1, "The class controls access to its internal state through a public interface."],
      ["In Java, a parent reference points to a child instance. Which implementation of an overridden public instance method runs?", ["Always the parent method", "Both automatically", "The child method", "Neither"], 2, "Dynamic dispatch chooses the override using the runtime class of the object."],
    ] },
  ] },
];
