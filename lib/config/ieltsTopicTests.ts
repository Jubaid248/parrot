import type { IeltsCueCard, IeltsTopic } from "@/lib/config/ieltsQuestions";

/**
 * Questions for practice tests 1–10, each built around one common IELTS theme. All are
 * original. Each topic has the three questions it is asked with, and no question appears
 * anywhere else in the bank.
 *
 * Test 6 (work or studies) opens with IELTS_WORK_STUDY, so it only has its second topic here.
 */

export const TOPIC_TEST_PART1: IeltsTopic[] = [
  // Test 1
  {
    id: "daily-routine",
    topic: "your daily routine",
    questions: [
      "What does a normal weekday look like for you?",
      "Which part of the day do you get the most done in?",
      "How has your routine changed in the last few years?",
    ],
  },
  {
    id: "dreams",
    topic: "dreams",
    questions: [
      "How often do you remember your dreams?",
      "Who do you talk to about your dreams?",
      "Do people in your country believe that dreams have a meaning?",
    ],
  },
  // Test 2
  {
    id: "hometown",
    topic: "your hometown",
    questions: [
      "Where is your hometown?",
      "What is your hometown best known for?",
      "How has your hometown changed since you were young?",
    ],
  },
  {
    id: "seasons",
    topic: "the seasons",
    questions: [
      "What seasons do you have in your country?",
      "Which season do you enjoy most?",
      "What do you do differently in summer and in winter?",
    ],
  },
  // Test 3
  {
    id: "favourite-place",
    topic: "your favourite places",
    questions: [
      "What is your favourite place in your town or city?",
      "How did you first find out about this place?",
      "Who do you usually go there with?",
    ],
  },
  {
    id: "the-sea",
    topic: "the sea",
    questions: [
      "How far do you live from the sea?",
      "What do you like to do when you are at the seaside?",
      "Would you like to live on an island?",
    ],
  },
  // Test 4
  {
    id: "childhood",
    topic: "your childhood",
    questions: [
      "What is your earliest memory?",
      "Who did you spend most of your time with as a child?",
      "What did you want to be when you grew up?",
    ],
  },
  {
    id: "bags",
    topic: "bags",
    questions: [
      "What kind of bag do you usually carry?",
      "What do you always keep in your bag?",
      "Have you ever lost a bag?",
    ],
  },
  // Test 5
  {
    id: "school-days",
    topic: "your school",
    questions: [
      "What was your first school like?",
      "Which subject did you find most interesting at school?",
      "How did you travel to school each day?",
    ],
  },
  {
    id: "libraries",
    topic: "libraries",
    questions: [
      "Is there a library near where you live?",
      "What do you use libraries for?",
      "How were libraries important to you when you were at school?",
    ],
  },
  // Test 6
  {
    id: "taking-breaks",
    topic: "taking breaks",
    questions: [
      "How often do you take a break when you are busy?",
      "What do you like to do during a short break?",
      "Do you find it hard to start again after a break?",
    ],
  },
  // Test 7
  {
    id: "hobbies",
    topic: "hobbies",
    questions: [
      "What hobbies do you have at the moment?",
      "How did you become interested in your main hobby?",
      "What hobbies are popular with people of your age?",
    ],
  },
  {
    id: "collecting",
    topic: "collecting things",
    questions: [
      "Did you collect anything when you were a child?",
      "What kinds of things do people in your country collect?",
      "If you had plenty of money, what would you start collecting?",
    ],
  },
  // Test 8
  {
    id: "food",
    topic: "food",
    questions: [
      "What is your favourite meal of the day?",
      "Is there any food that you really don't like?",
      "What food from another country would you like to try?",
    ],
  },
  {
    id: "restaurants",
    topic: "restaurants",
    questions: [
      "How often do you eat in a restaurant?",
      "What kinds of restaurant are there in your area?",
      "When did you last go to a restaurant with your family?",
    ],
  },
  // Test 9
  {
    id: "computers",
    topic: "computers",
    questions: [
      "How much time do you spend on a computer each day?",
      "When did you first use a computer?",
      "What would you like to be able to do better on a computer?",
    ],
  },
  {
    id: "television",
    topic: "television",
    questions: [
      "What kinds of television programme do you watch?",
      "How is the way you watch television different from the way your parents watch it?",
      "Have you ever learned something useful from a television programme?",
    ],
  },
  // Test 10
  {
    id: "friends-family",
    topic: "your friends and family",
    questions: [
      "How many people are there in your family?",
      "What do you and your friends enjoy doing together?",
      "Which person in your family are you most similar to?",
    ],
  },
  {
    id: "laughing",
    topic: "laughing",
    questions: [
      "What kinds of things make you laugh?",
      "Who is the funniest person you know?",
      "When was the last time you laughed a lot?",
    ],
  },
];

export const TOPIC_TEST_CARDS: IeltsCueCard[] = [
  {
    id: "part-of-day",
    topic: "A part of your day",
    mainPrompt: "Describe a part of your day that you always look forward to.",
    bulletPoints: ["when this part of the day is", "what you do during it", "who you are with", "and explain why you look forward to this part of your day"],
    roundingOff: ["Do you ever miss this part of your day?", "Would you change anything else about your day?"],
    discussionLead: "a part of your day that you look forward to",
    part3Themes: [
      {
        theme: "daily routines",
        questions: [
          "How do the daily routines of students and working people differ in your country?",
          "What are the benefits of having a fixed routine?",
          "Why do some people dislike doing the same things every day?",
          "Will people's daily lives become busier or less busy in the future?",
        ],
      },
      {
        theme: "managing time",
        questions: [
          "What do people waste the most time on these days?",
          "Are some people naturally better at organising their time than others?",
          "Should employers let their staff choose their own working hours?",
        ],
      },
    ],
  },
  {
    id: "show-visitor",
    topic: "A place to show a visitor",
    mainPrompt: "Describe a place in your hometown that you would take a visitor to.",
    bulletPoints: ["where this place is", "what a visitor can see or do there", "when is the best time to go", "and explain why you would take a visitor to this place"],
    roundingOff: ["Have you taken anyone there before?", "Is it expensive to visit?"],
    discussionLead: "a place in your hometown that you would show to a visitor",
    part3Themes: [
      {
        theme: "living in towns and villages",
        questions: [
          "Why do many young people leave small towns and villages?",
          "Is life in a village healthier than life in a city?",
          "What would encourage more people to stay in the place where they were born?",
          "Do you think small villages will still exist in a hundred years' time?",
        ],
      },
      {
        theme: "local identity",
        questions: [
          "What makes people feel proud of their hometown?",
          "Do newcomers usually change a place, or does the place change them?",
          "Are the differences between one region and another disappearing?",
        ],
      },
    ],
  },
  {
    id: "natural-place",
    topic: "A beautiful natural place",
    mainPrompt: "Describe a beautiful natural place that you would like to visit again.",
    bulletPoints: ["where this place is", "when you went there", "what it looked like", "and explain why you would like to go back to this place"],
    roundingOff: ["Did you take any pictures there?", "Is it easy to get to?"],
    discussionLead: "a beautiful natural place",
    part3Themes: [
      {
        theme: "spending time in nature",
        questions: [
          "What outdoor activities do families enjoy in your country?",
          "Do people who live in cities need nature more than people who live in the countryside?",
          "Why do many children spend less time outdoors than their parents did?",
          "Could virtual reality ever replace a real visit to a forest or a mountain?",
        ],
      },
      {
        theme: "looking after beautiful places",
        questions: [
          "What damage do visitors sometimes do to natural places?",
          "Should people have to pay to enter national parks?",
          "Is it ever right to close a beautiful place to the public?",
        ],
      },
    ],
  },
  {
    id: "important-person-childhood",
    topic: "An important person from your childhood",
    mainPrompt: "Describe a person who was important to you when you were a child.",
    bulletPoints: ["who this person was", "how you knew them", "what you did together", "and explain why this person was important to you"],
    roundingOff: ["Do you still see this person?", "Did other members of your family know them well?"],
    discussionLead: "someone who was important in your childhood",
    part3Themes: [
      {
        theme: "childhood now and in the past",
        questions: [
          "What kinds of games do children in your country play these days?",
          "Do children today have more freedom than their grandparents had?",
          "How much free time should a child have each day?",
          "Will childhood be shorter for future generations?",
        ],
      },
      {
        theme: "memory",
        questions: [
          "Why do people remember some events clearly and forget others?",
          "Do photographs help our memories, or do they replace them?",
          "Is it useful for schools to ask students to memorise facts?",
        ],
      },
    ],
  },
  {
    id: "difficult-subject",
    topic: "A difficult subject",
    mainPrompt: "Describe something you studied that you found difficult at first.",
    bulletPoints: ["what you studied", "where and when you studied it", "what made it difficult", "and explain how you became better at it"],
    roundingOff: ["Do you still use what you learned?", "Did your friends find it difficult too?"],
    discussionLead: "something you found difficult to study",
    part3Themes: [
      {
        theme: "schools and students",
        questions: [
          "What do most parents look for when they choose a school?",
          "Should students be able to choose all of their own subjects?",
          "How fair are exams as a way of judging students?",
          "What subjects might be added to the school timetable in the future?",
        ],
      },
      {
        theme: "learning as an adult",
        questions: [
          "Why do some adults go back to studying later in life?",
          "What advantages do adults have over children when they learn something new?",
          "Should governments pay for adults to train for a new career?",
        ],
      },
    ],
  },
  {
    id: "interesting-job",
    topic: "An interesting job",
    mainPrompt: "Describe a job that you think would be interesting to do.",
    bulletPoints: ["what the job is", "how you know about it", "what skills a person needs for it", "and explain why you think this job would be interesting"],
    roundingOff: ["Do you know anyone who does this job?", "Would your family like you to do it?"],
    discussionLead: "a job you think would be interesting",
    part3Themes: [
      {
        theme: "choosing a career",
        questions: [
          "Which jobs are most respected in your country?",
          "Is a high salary more important than enjoying your work?",
          "At what age should people decide what career they want?",
          "Do you think people will change careers more often in the future?",
        ],
      },
      {
        theme: "changes in working life",
        questions: [
          "What kinds of jobs have disappeared in recent years?",
          "Who gains more when people work from home, the company or the employee?",
          "How should societies help workers whose jobs are taken over by machines?",
        ],
      },
    ],
  },
  {
    id: "new-hobby",
    topic: "A hobby to take up",
    mainPrompt: "Describe a hobby that you would like to take up in the future.",
    bulletPoints: ["what the hobby is", "what you would need in order to start", "who you would like to do it with", "and explain why you would like to take up this hobby"],
    roundingOff: ["Why haven't you started this hobby yet?", "Is it an expensive hobby?"],
    discussionLead: "a hobby you would like to take up",
    part3Themes: [
      {
        theme: "people and their hobbies",
        questions: [
          "How do people usually choose a hobby?",
          "Are hobbies more important for retired people than for people who work?",
          "Why do people often give up their hobbies when they get older?",
          "In what ways might the hobbies of the future be different from today's?",
        ],
      },
      {
        theme: "hobbies, money and skills",
        questions: [
          "What useful skills can people gain from a hobby?",
          "Is it a good idea to turn a hobby into a business?",
          "Should companies care about the hobbies of the people they employ?",
        ],
      },
    ],
  },
  {
    id: "place-to-eat",
    topic: "A place to eat",
    mainPrompt: "Describe a café or restaurant that you enjoy going to.",
    bulletPoints: ["where this place is", "what kind of food and drink it serves", "what it looks like inside", "and explain why you enjoy going there"],
    roundingOff: ["Is it usually busy?", "Would you like to work in a place like this?"],
    discussionLead: "a café or restaurant you enjoy",
    part3Themes: [
      {
        theme: "eating out",
        questions: [
          "On what occasions do people in your country eat out?",
          "Why do some people prefer small local restaurants to large chains?",
          "How important is good service compared with good food?",
          "Will home delivery make restaurants less important in the future?",
        ],
      },
      {
        theme: "traditional food",
        questions: [
          "How do young people learn to cook traditional dishes?",
          "Is traditional food always healthier than modern food?",
          "Can sharing food help people from different cultures understand each other?",
        ],
      },
    ],
  },
  {
    id: "hard-to-use",
    topic: "Something difficult to use",
    mainPrompt: "Describe a piece of technology that you found hard to use at first.",
    bulletPoints: ["what it was", "why you needed to use it", "what problems you had with it", "and explain how you learned to use it"],
    roundingOff: ["Do you find it easy to use now?", "Do you usually read the instructions?"],
    discussionLead: "a piece of technology that was hard to use",
    part3Themes: [
      {
        theme: "machines in the home",
        questions: [
          "Which machines have changed home life the most?",
          "Do modern machines really save people time?",
          "Why do people replace machines that still work?",
          "Would you trust a robot to look after a child or an older person?",
        ],
      },
      {
        theme: "different generations and technology",
        questions: [
          "What difficulties do older people have with new technology?",
          "Who should teach older people to use new technology, their families or the government?",
          "Could people without the internet be left behind by society?",
        ],
      },
    ],
  },
  {
    id: "positive-friend",
    topic: "A friend who cheers you up",
    mainPrompt: "Describe a friend who always makes you feel better when you are sad.",
    bulletPoints: ["who this friend is", "how you met", "what this friend says or does", "and explain why this friend makes you feel better"],
    roundingOff: ["Are you good at cheering this friend up?", "How often do the two of you meet?"],
    discussionLead: "a friend who makes you feel better",
    part3Themes: [
      {
        theme: "friendship",
        questions: [
          "What qualities do people look for in a close friend?",
          "Is it better to have a few close friends or a large number of friends?",
          "How do friendships change when people get married or start a family?",
          "Do you think friendship will matter as much to people in fifty years' time?",
        ],
      },
      {
        theme: "roles in the family",
        questions: [
          "Who usually makes the important decisions in a family?",
          "Should parents be friends with their children?",
          "Why do some families live far apart these days?",
        ],
      },
    ],
  },
];
