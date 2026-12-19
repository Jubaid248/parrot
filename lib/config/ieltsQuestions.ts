/**
 * IELTS Speaking questions. Every question is original, written to the pattern of the
 * official practice tests:
 *  - Part 1: everyday topics of four questions. About two thirds are Wh- questions, most are
 *    about the present, with one about the past or an imagined situation. Yes/no questions
 *    are fewer and "Do you prefer X or Y?" is rare. Each one stands on its own, with no
 *    separate "Why?" afterwards.
 *  - Part 2: a task card with three points and a final "and explain" line, then one or
 *    two short rounding-off questions.
 *  - Part 3: two discussion topics linked to the card, seven questions in all, moving from
 *    describing, to comparing or judging, to speculating or arguing a view.
 *
 * lib/config/ieltsTestList.ts arranges these, and the ones in ieltsTopicTests.ts, into the
 * numbered practice tests.
 */

export interface IeltsTopic {
  id: string;
  /** Lowercase so it reads naturally in "Let's talk about ..." */
  topic: string;
  questions: string[];
}

export interface IeltsPart3Theme {
  /** Lowercase so it reads naturally in "Let's consider first of all ..." */
  theme: string;
  /** Four for the first theme and three for the second, from describing to speculating. */
  questions: string[];
}

export interface IeltsCueCard {
  id: string;
  topic: string;
  mainPrompt: string;
  /** Three points, then the "and explain" line. */
  bulletPoints: [string, string, string, string];
  roundingOff: [string, string];
  /** Lowercase phrase for "We've been talking about ..." */
  discussionLead: string;
  part3Themes: [IeltsPart3Theme, IeltsPart3Theme];
}

// ─── Part 1: work or studies ──────────────────────────────────────────────────

export const IELTS_WORK_STUDY = {
  id: "work-study",
  topic: "what you do",
  opener: "Do you work, or are you a student?",
  work: [
    "What does your job involve?",
    "What do you like most about your job?",
    "What job would you like to be doing in five years' time?",
  ],
  study: [
    "What subject are you studying?",
    "What do you like most about your studies?",
    "What would you like to do when you finish your studies?",
  ],
  graduate: [
    "What did you study?",
    "What did you enjoy most about being a student?",
    "What kind of work would you like to do?",
  ],
  other: [
    "How do you usually spend your day?",
    "What do you enjoy doing most during the week?",
    "What kind of work would you like to do in the future?",
  ],
};

// ─── Part 1: everyday topics ────────────────────────────────────────────────

export const IELTS_PART1_TOPICS: IeltsTopic[] = [
  {
    id: "finding-your-way",
    topic: "finding your way",
    questions: [
      "How do you usually find your way to a place you haven't been to before?",
      "How often do you use a paper map?",
      "When was the last time you got lost?",
      "How good are you at giving directions to other people?",
    ],
  },
  {
    id: "snacks",
    topic: "snacks",
    questions: [
      "What do you usually eat when you're hungry between meals?",
      "Where do you normally buy snacks?",
      "What snacks did you eat when you were a child?",
      "How healthy are the snacks that people eat in your country?",
    ],
  },
  {
    id: "handwriting",
    topic: "writing by hand",
    questions: [
      "How often do you write something by hand?",
      "What kinds of things do you write by hand?",
      "Who taught you to write when you were a child?",
      "Is it important to you to have neat handwriting?",
    ],
  },
  {
    id: "weekends",
    topic: "weekends",
    questions: [
      "What do you usually do at the weekend?",
      "Who do you like to spend your weekends with?",
      "What did you do last weekend?",
      "If you had an extra day off every week, how would you spend it?",
    ],
  },
  {
    id: "clothes",
    topic: "clothes",
    questions: [
      "What kind of clothes do you feel most comfortable in?",
      "How often do you buy new clothes?",
      "On what occasions do you wear formal clothes?",
      "Do you ever ask other people for advice about what to wear?",
    ],
  },
  {
    id: "noise",
    topic: "noise",
    questions: [
      "How noisy is the place where you live?",
      "What sounds do you find relaxing?",
      "What do you do if there is too much noise when you are trying to work or study?",
      "Do you ever make a lot of noise yourself?",
    ],
  },
  {
    id: "buses-trains",
    topic: "buses and trains",
    questions: [
      "How often do you travel by bus or train?",
      "What do you usually do during a long bus or train journey?",
      "How easy is it to use public transport in your town or city?",
      "What would make you use buses and trains more often?",
    ],
  },
  {
    id: "photographs",
    topic: "taking photographs",
    questions: [
      "What do you most like taking photographs of?",
      "How often do you look at your old photographs?",
      "Do you like being in photographs yourself?",
      "Would you like to have lessons in photography?",
    ],
  },
  {
    id: "cooking",
    topic: "cooking",
    questions: [
      "Who does most of the cooking in your home?",
      "What was the first dish you learned to make?",
      "How often do you try cooking something new?",
      "What dish would you cook for a visitor from another country?",
    ],
  },
  {
    id: "being-on-time",
    topic: "being on time",
    questions: [
      "How important is it to you to be on time?",
      "What do you do to make sure you aren't late for something?",
      "How do you feel when you have to wait for someone who is late?",
      "Have you ever missed something important because you were late?",
    ],
  },
  {
    id: "presents",
    topic: "presents",
    questions: [
      "When do people usually give presents in your country?",
      "How easy is it for you to choose presents for other people?",
      "What was the last present you received?",
      "Have you ever made a present for someone?",
    ],
  },
  {
    id: "internet",
    topic: "using the internet",
    questions: [
      "What do you use the internet for most often?",
      "How did you learn to use the internet?",
      "Is there anything you don't like about using the internet?",
      "How would you spend a day without the internet?",
    ],
  },
  {
    id: "parks-trees",
    topic: "parks and trees",
    questions: [
      "How many parks are there near where you live?",
      "What do people usually do in the parks in your town or city?",
      "Did you play in parks when you were a child?",
      "Where would you like to see more trees planted?",
    ],
  },
  {
    id: "keeping-in-touch",
    topic: "keeping in touch with people",
    questions: [
      "How do you usually keep in touch with your friends?",
      "Which member of your family do you contact most often?",
      "Have you ever lost touch with a good friend?",
      "What's the best way to stay in contact with someone who lives far away?",
    ],
  },
  {
    id: "sleep",
    topic: "sleep",
    questions: [
      "How many hours do you usually sleep at night?",
      "What helps you to fall asleep?",
      "Do you ever sleep during the day?",
      "What do you do if you can't sleep?",
    ],
  },
  {
    id: "sport",
    topic: "sport",
    questions: [
      "What sports are popular in your country?",
      "How often do you play sport?",
      "What sports did you do at school?",
      "Is there a sport you would like to try in the future?",
    ],
  },
  {
    id: "music",
    topic: "music",
    questions: [
      "When do you usually listen to music?",
      "What kind of music do you like most?",
      "Have you ever been to a concert?",
      "If you could learn to play any musical instrument, which one would you choose?",
    ],
  },
  {
    id: "colours",
    topic: "colours",
    questions: [
      "What colours do you like to wear?",
      "What colour are the walls in your home?",
      "Have you always liked the same colours?",
      "Are there any colours that have a special meaning in your country?",
    ],
  },
  {
    id: "languages",
    topic: "learning languages",
    questions: [
      "How many languages can you speak?",
      "What do you find most difficult about learning a language?",
      "How were languages taught at your school?",
      "Which other language would you like to learn in the future?",
    ],
  },
  {
    id: "museums",
    topic: "museums",
    questions: [
      "Are there many museums in your town or city?",
      "How often do you go to museums?",
      "When did you last visit a museum?",
      "If you could open a museum, what would you put in it?",
    ],
  },
  {
    id: "weather",
    topic: "the weather",
    questions: [
      "What's the weather usually like at this time of year in your country?",
      "What kind of weather do you like best?",
      "How does the weather affect your mood?",
      "Would you like to live in a country with a very different climate?",
    ],
  },
  {
    id: "money",
    topic: "money",
    questions: [
      "What do you spend most of your money on?",
      "How do you usually pay for things in shops?",
      "Did you get pocket money when you were a child?",
      "How good are you at saving money?",
    ],
  },
  {
    id: "walking",
    topic: "walking",
    questions: [
      "How much walking do you do on a normal day?",
      "Where is a good place to go for a walk near your home?",
      "Who do you like to go for walks with?",
      "Would you like to do more walking than you do now?",
    ],
  },
  {
    id: "news",
    topic: "the news",
    questions: [
      "How do you usually find out what is happening in the world?",
      "What kind of news are you most interested in?",
      "How often do you talk about the news with other people?",
      "Have you ever been in the news, or known someone who was?",
    ],
  },
  {
    id: "plants",
    topic: "plants and flowers",
    questions: [
      "Do you have any plants in your home?",
      "When do people give flowers in your country?",
      "Have you ever grown a plant yourself?",
      "What plants or flowers would you choose if you had a garden?",
    ],
  },
  {
    id: "breakfast",
    topic: "breakfast",
    questions: [
      "What do you usually have for breakfast?",
      "What time do you normally have breakfast?",
      "Is your breakfast at weekends different from your breakfast on other days?",
      "What do people in your country traditionally eat for breakfast?",
    ],
  },
  {
    id: "shoes",
    topic: "shoes",
    questions: [
      "How many pairs of shoes do you have?",
      "Where do you usually buy your shoes?",
      "What's more important to you when you buy shoes, comfort or style?",
      "Have you ever bought shoes online?",
    ],
  },
  {
    id: "neighbours",
    topic: "neighbours",
    questions: [
      "How well do you know your neighbours?",
      "How often do you see the people who live near you?",
      "Have you ever helped one of your neighbours?",
      "What makes someone a good neighbour?",
    ],
  },
  {
    id: "reading",
    topic: "reading",
    questions: [
      "What kinds of things do you like to read?",
      "Where do you usually read?",
      "What was your favourite book when you were a child?",
      "Do you ever give books to other people as presents?",
    ],
  },
  {
    id: "tea-coffee",
    topic: "tea and coffee",
    questions: [
      "How much tea or coffee do you drink every day?",
      "Where do you like to go for a cup of tea or coffee?",
      "When did you first try tea or coffee?",
      "What do you usually offer visitors to drink in your home?",
    ],
  },
  {
    id: "shopping",
    topic: "shopping",
    questions: [
      "How often do you go shopping?",
      "What kind of shops are there near your home?",
      "Do you enjoy going shopping with other people?",
      "What was the last thing you bought online?",
    ],
  },
  {
    id: "your-phone",
    topic: "your phone",
    questions: [
      "What do you use your phone for most often?",
      "How old were you when you got your first phone?",
      "When do you usually turn your phone off?",
      "How would you feel if you lost your phone?",
    ],
  },
  {
    id: "art",
    topic: "art",
    questions: [
      "What kind of art do you like?",
      "Did you enjoy art lessons at school?",
      "How often do you draw or paint?",
      "What pictures do you have on the walls of your home?",
    ],
  },
  {
    id: "housework",
    topic: "housework",
    questions: [
      "What housework do you do at home?",
      "Is there any housework that you enjoy doing?",
      "What jobs did you do around the house as a child?",
      "If a robot could do one job in your home, what would you choose?",
    ],
  },
  {
    id: "birthdays",
    topic: "birthdays",
    questions: [
      "How do you usually celebrate your birthday?",
      "Do you find it easy to remember other people's birthdays?",
      "What did you do on your last birthday?",
      "Which birthdays are most important in your country?",
    ],
  },
  {
    id: "science",
    topic: "science",
    questions: [
      "What science subjects did you study at school?",
      "How interested are you in science now?",
      "Have you ever been to a science museum?",
      "What would you like scientists to invent in the future?",
    ],
  },
  {
    id: "cycling",
    topic: "cycling",
    questions: [
      "How popular is cycling in your country?",
      "How old were you when you learned to ride a bicycle?",
      "When did you last ride a bicycle?",
      "How safe is it to cycle in your town or city?",
    ],
  },
  {
    id: "names",
    topic: "names",
    questions: [
      "Does your name have a special meaning?",
      "Who chose your name?",
      "What names are common in your country?",
      "How good are you at remembering people's names?",
    ],
  },
  {
    id: "mornings",
    topic: "mornings",
    questions: [
      "What time do you usually get up?",
      "What's the first thing you do in the morning?",
      "How easy do you find it to get up early?",
      "What would your perfect morning be like?",
    ],
  },
  {
    id: "games",
    topic: "games",
    questions: [
      "What games do you enjoy playing?",
      "Who do you usually play games with?",
      "What games did you play when you were a child?",
      "How do you feel when you lose a game?",
    ],
  },
];

// ─── Parts 2 and 3 ──────────────────────────────────────────────────────────

export const IELTS_CUE_CARDS: IeltsCueCard[] = [
  {
    id: "useful-advice",
    topic: "Useful advice",
    mainPrompt: "Describe some useful advice that someone gave you.",
    bulletPoints: ["who gave you this advice", "what the advice was", "what you did after you were given it", "and explain why this advice was useful to you"],
    roundingOff: ["Do you often ask this person for advice?", "Are you good at giving advice to other people?"],
    discussionLead: "some useful advice you were given",
    part3Themes: [
      {
        theme: "giving and receiving advice",
        questions: [
          "What kinds of things do young people usually ask their parents for advice about?",
          "Is it better to ask a friend or a professional for advice about a serious problem?",
          "How is the advice parents give today different from the advice their own parents gave them?",
          "Why do you think some people find it hard to follow advice, even when they know it is good?",
        ],
      },
      {
        theme: "advice from experts",
        questions: [
          "What kinds of advice do people most often look for online?",
          "How does online advice compare with the advice people used to get from books?",
          "Do you think people will one day trust computers more than human experts?",
        ],
      },
    ],
  },
  {
    id: "place-to-relax",
    topic: "A place to relax",
    mainPrompt: "Describe a place you like to go to when you want to relax.",
    bulletPoints: ["where this place is", "how often you go there", "what you do when you are there", "and explain why you find this place relaxing"],
    roundingOff: ["Do other people you know like this place too?", "Do you prefer relaxing alone or with other people?"],
    discussionLead: "a place where you go to relax",
    part3Themes: [
      {
        theme: "free time and relaxation",
        questions: [
          "What are the most popular ways of relaxing in your country?",
          "Do older and younger people like to relax in different ways?",
          "Is it possible to relax properly while using a phone or computer?",
          "Do you think people will have more free time in the future than they do now?",
        ],
      },
      {
        theme: "public spaces in cities",
        questions: [
          "What kinds of public spaces do people in cities need?",
          "Should governments spend more money on parks than on sports facilities?",
          "How might the design of cities need to change over the next fifty years?",
        ],
      },
    ],
  },
  {
    id: "mistake",
    topic: "A mistake",
    mainPrompt: "Describe a mistake you made that you learned something from.",
    bulletPoints: ["what the mistake was", "when and where you made it", "what you did about it", "and explain what you learned from making this mistake"],
    roundingOff: ["Did you tell anyone about it at the time?", "Do you think you would make the same mistake today?"],
    discussionLead: "a mistake you learned from",
    part3Themes: [
      {
        theme: "children and mistakes",
        questions: [
          "What sorts of mistakes do children often make at school?",
          "Should parents let children make their own mistakes, or try to prevent them?",
          "How should adults react when a child makes a mistake?",
          "Do you think schools put too much pressure on children to get everything right?",
        ],
      },
      {
        theme: "mistakes at work",
        questions: [
          "Why do people sometimes make mistakes at work?",
          "In which professions do mistakes have the most serious consequences?",
          "Will technology make human mistakes less common in the future?",
        ],
      },
    ],
  },
  {
    id: "old-object",
    topic: "An old object",
    mainPrompt: "Describe something old that your family has kept for a long time.",
    bulletPoints: ["what this thing is", "how your family got it", "where it is kept", "and explain why your family has kept it for so long"],
    roundingOff: ["Would your family ever sell it?", "Do you generally like old things?"],
    discussionLead: "something old that your family has kept",
    part3Themes: [
      {
        theme: "keeping things",
        questions: [
          "What kinds of things do families in your country like to keep?",
          "Why do some people find it difficult to throw things away?",
          "Is it wasteful to keep things that nobody uses?",
          "Do you think people will value physical objects less as more things become digital?",
        ],
      },
      {
        theme: "learning about the past",
        questions: [
          "How do people today learn about the history of their country?",
          "Is visiting a museum a better way of learning history than studying it at school?",
          "Some people say that knowing about the past helps us plan the future. Do you agree?",
        ],
      },
    ],
  },
  {
    id: "taught-someone",
    topic: "Teaching someone",
    mainPrompt: "Describe a time when you taught someone how to do something.",
    bulletPoints: ["who you taught", "what you taught them to do", "how you taught them", "and explain how you felt about teaching this person"],
    roundingOff: ["Can that person still do it now?", "Would you like to be a teacher?"],
    discussionLead: "a time when you taught someone something",
    part3Themes: [
      {
        theme: "practical skills",
        questions: [
          "What practical skills do children usually learn from their families?",
          "Which are more useful in adult life, practical skills or academic knowledge?",
          "Should schools spend more time teaching practical skills?",
          "Are there any practical skills that people may no longer need in the future?",
        ],
      },
      {
        theme: "teachers and teaching",
        questions: [
          "What makes someone a good teacher?",
          "How has the relationship between teachers and students changed in recent years?",
          "To what extent could computers replace teachers?",
        ],
      },
    ],
  },
  {
    id: "building",
    topic: "An interesting building",
    mainPrompt: "Describe a building in your town or city that you find interesting.",
    bulletPoints: ["where this building is", "what it looks like", "what it is used for", "and explain why you find this building interesting"],
    roundingOff: ["Have you been inside this building?", "Do many visitors go to see it?"],
    discussionLead: "a building you find interesting",
    part3Themes: [
      {
        theme: "homes and housing",
        questions: [
          "What types of home are most popular in your country?",
          "What are the advantages of living in a tall apartment building compared with a house?",
          "Is it better for young people to rent a home or to buy one?",
          "How do you think people's homes will be different in fifty years' time?",
        ],
      },
      {
        theme: "old and new buildings",
        questions: [
          "Why do many people like visiting historic buildings?",
          "Is it right to spend public money on old buildings when a city needs new housing?",
          "Do you think modern buildings make cities around the world look too similar?",
        ],
      },
    ],
  },
  {
    id: "group-work",
    topic: "Working in a group",
    mainPrompt: "Describe a time when you worked with other people to achieve something.",
    bulletPoints: ["who you worked with", "what you were trying to achieve", "what part you played in the group", "and explain how you felt about working with these people"],
    roundingOff: ["Are you still in contact with those people?", "Do you generally prefer working alone or in a group?"],
    discussionLead: "working with other people",
    part3Themes: [
      {
        theme: "teamwork",
        questions: [
          "In what kinds of jobs is teamwork particularly important?",
          "What are the disadvantages of working in a team rather than alone?",
          "What can a group do when two of its members strongly disagree?",
          "Will working from home change the way people work together in the future?",
        ],
      },
      {
        theme: "leadership",
        questions: [
          "What qualities does a person need to lead a group well?",
          "Are people born as good leaders, or is leadership something they learn?",
          "Should leaders of companies be held responsible for the mistakes of their staff?",
        ],
      },
    ],
  },
  {
    id: "long-journey",
    topic: "A long journey",
    mainPrompt: "Describe a long journey you would like to make one day.",
    bulletPoints: ["where you would go", "how you would travel", "who you would go with", "and explain why you would like to make this journey"],
    roundingOff: ["Do you think you will really make this journey?", "Do you usually enjoy long journeys?"],
    discussionLead: "a long journey you would like to make",
    part3Themes: [
      {
        theme: "reasons for travelling",
        questions: [
          "Why do people in your country usually travel long distances?",
          "Do people learn more from travelling than from reading about other places?",
          "Do people today travel too quickly to understand the places they visit?",
          "How might people's reasons for travelling change in the future?",
        ],
      },
      {
        theme: "travel and the environment",
        questions: [
          "What problems can large numbers of tourists cause?",
          "Should people pay more for types of transport that damage the environment?",
          "Is it realistic to expect people to travel less in order to protect the planet?",
        ],
      },
    ],
  },
  {
    id: "helpful-app",
    topic: "A helpful app",
    mainPrompt: "Describe a website or app that helps you in your daily life.",
    bulletPoints: ["what the website or app is", "how you found out about it", "how often you use it", "and explain how it helps you in your daily life"],
    roundingOff: ["Do many people you know use it?", "Is there anything you don't like about it?"],
    discussionLead: "a website or app that helps you",
    part3Themes: [
      {
        theme: "technology in everyday life",
        questions: [
          "What everyday tasks do people now use technology for?",
          "Has technology made people's lives simpler or more complicated?",
          "How do people cope when the technology they depend on stops working?",
          "Are there any areas of life where technology should not be used?",
        ],
      },
      {
        theme: "personal information online",
        questions: [
          "What kinds of personal information do people share on the internet?",
          "Are young people more careless than older people about sharing information online?",
          "How far should governments control what companies do with people's data?",
        ],
      },
    ],
  },
  {
    id: "family-event",
    topic: "A family event",
    mainPrompt: "Describe a family event that you enjoyed taking part in.",
    bulletPoints: ["what the event was", "where and when it took place", "what you did at the event", "and explain why you enjoyed taking part in it"],
    roundingOff: ["Does your family often have events like this?", "Who usually organises events in your family?"],
    discussionLead: "a family event you enjoyed",
    part3Themes: [
      {
        theme: "family celebrations",
        questions: [
          "What events do families in your country usually celebrate together?",
          "Are family celebrations as important now as they were in the past?",
          "How are celebrations in cities different from celebrations in villages?",
          "Do you think people spend too much money on events such as weddings?",
        ],
      },
      {
        theme: "family life today",
        questions: [
          "How do family members in your country usually help each other?",
          "What are the benefits of grandparents living in the same home as their grandchildren?",
          "How is family life likely to change over the next twenty or thirty years?",
        ],
      },
    ],
  },
  {
    id: "decision",
    topic: "An important decision",
    mainPrompt: "Describe an important decision that you had to make.",
    bulletPoints: ["what the decision was", "when you had to make it", "how you decided what to do", "and explain why this decision was important to you"],
    roundingOff: ["Do you think it was the right decision?", "Do you usually make decisions quickly?"],
    discussionLead: "an important decision you made",
    part3Themes: [
      {
        theme: "decisions young people make",
        questions: [
          "What important decisions do young people have to make when they leave school?",
          "At what age are people ready to make important decisions by themselves?",
          "How much influence should parents have on their children's decisions?",
          "Some people say that young people today have too many choices. Do you agree?",
        ],
      },
      {
        theme: "decisions that affect society",
        questions: [
          "How do people in your country have a say in local decisions?",
          "Who should make decisions about the environment, experts or ordinary people?",
          "Will governments rely more on computers to make decisions in the future?",
        ],
      },
    ],
  },
  {
    id: "wild-animal",
    topic: "A wild animal",
    mainPrompt: "Describe a wild animal that you would like to know more about.",
    bulletPoints: ["what the animal is", "where this animal lives", "what you already know about it", "and explain why you would like to know more about this animal"],
    roundingOff: ["Have you ever seen this animal?", "Do you enjoy watching programmes about nature?"],
    discussionLead: "a wild animal you would like to know more about",
    part3Themes: [
      {
        theme: "people and animals",
        questions: [
          "In what ways do people use animals in your country?",
          "Is it better for children to learn about animals in a zoo or from films?",
          "Why do some people treat their pets like members of the family?",
          "Do you think people's attitudes to animals will change in the future?",
        ],
      },
      {
        theme: "protecting the natural world",
        questions: [
          "Why are some wild animals in danger of disappearing?",
          "Who should be responsible for protecting endangered animals, individuals or governments?",
          "Is it possible for economies to grow without harming the natural world?",
        ],
      },
    ],
  },
  {
    id: "interesting-conversation",
    topic: "An interesting conversation",
    mainPrompt: "Describe an interesting conversation you had with someone you did not know well.",
    bulletPoints: ["who you had this conversation with", "where you were at the time", "what you talked about", "and explain why you found this conversation interesting"],
    roundingOff: ["Have you spoken to this person since then?", "Do you find it easy to talk to people you don't know?"],
    discussionLead: "an interesting conversation you had",
    part3Themes: [
      {
        theme: "making friends",
        questions: [
          "Where do people usually make new friends in your country?",
          "Is it harder for adults than for children to make friends?",
          "What can make a long friendship come to an end?",
          "Can a friendship that exists only online be as strong as one in real life?",
        ],
      },
      {
        theme: "communicating with others",
        questions: [
          "What makes someone a good person to have a conversation with?",
          "Why do misunderstandings sometimes happen between people from different cultures?",
          "How will technology change the way people communicate in the future?",
        ],
      },
    ],
  },
  {
    id: "waiting",
    topic: "Waiting for something",
    mainPrompt: "Describe a time when you had to wait a long time for something you wanted.",
    bulletPoints: ["what you were waiting for", "how long you had to wait", "what you did while you were waiting", "and explain how you felt when you finally got it"],
    roundingOff: ["Was it worth waiting for?", "Are you generally a patient person?"],
    discussionLead: "waiting for something you wanted",
    part3Themes: [
      {
        theme: "patience",
        questions: [
          "In what situations do people often have to wait?",
          "Are people less patient now than they were in the past?",
          "Are there situations in which being impatient is useful?",
          "How can parents teach their children to be patient?",
        ],
      },
      {
        theme: "the pace of life",
        questions: [
          "What kinds of services do people expect to be very fast these days?",
          "What are the disadvantages of living life at a fast pace?",
          "Do you think more people will choose a slower way of life in the future?",
        ],
      },
    ],
  },
  {
    id: "physical-activity",
    topic: "A physical activity",
    mainPrompt: "Describe a physical activity that you enjoy or used to enjoy doing.",
    bulletPoints: ["what the activity is", "where you did it", "who you did it with", "and explain why you enjoyed doing this activity"],
    roundingOff: ["Is this activity popular in your country?", "Is there another activity you would like to try?"],
    discussionLead: "a physical activity you enjoy",
    part3Themes: [
      {
        theme: "keeping fit",
        questions: [
          "What do people in your country do to keep fit?",
          "Why do some people stop doing physical activities as they get older?",
          "Should sport be a compulsory subject at every school?",
          "Should employers do more to keep their staff healthy?",
        ],
      },
      {
        theme: "professional sport",
        questions: [
          "Why do so many people enjoy watching professional sport?",
          "Do you think top sports people deserve to earn as much money as they do?",
          "Are international sports competitions a good way of bringing countries together?",
        ],
      },
    ],
  },
  {
    id: "film-or-series",
    topic: "A film or series",
    mainPrompt: "Describe a film or television series that you would recommend to other people.",
    bulletPoints: ["what the film or series is called", "when you watched it", "what it is about", "and explain why you would recommend it to other people"],
    roundingOff: ["Who do you think would enjoy it most?", "Do you prefer watching things alone or with other people?"],
    discussionLead: "a film or series you would recommend",
    part3Themes: [
      {
        theme: "watching films",
        questions: [
          "What kinds of film are most popular with young people in your country?",
          "How is watching a film at the cinema different from watching it at home?",
          "Why do some films stay popular for many decades?",
          "Do you think cinemas will still exist in thirty years' time?",
        ],
      },
      {
        theme: "the influence of film and television",
        questions: [
          "What can people learn from watching films from other countries?",
          "Should there be limits on what can be shown in films for young people?",
          "How far can films and television change the way a society thinks?",
        ],
      },
    ],
  },
  {
    id: "disappointing-purchase",
    topic: "A disappointing purchase",
    mainPrompt: "Describe something you bought that you were not happy with.",
    bulletPoints: ["what you bought", "where you bought it", "what you did about it", "and explain why you were not happy with it"],
    roundingOff: ["Have you bought anything from the same place since then?", "Do you usually complain if something is wrong?"],
    discussionLead: "something you bought and were not happy with",
    part3Themes: [
      {
        theme: "shopping habits",
        questions: [
          "How have people's shopping habits changed in your country?",
          "Why do some people buy things that they do not need?",
          "What are the disadvantages of buying clothes without trying them on first?",
          "Do you think shops in town centres will disappear one day?",
        ],
      },
      {
        theme: "advertising",
        questions: [
          "What kinds of advertising do people see most often these days?",
          "Are advertisements more effective when famous people appear in them?",
          "Some people think advertising aimed at children should be banned. Do you agree?",
        ],
      },
    ],
  },
  {
    id: "ambition",
    topic: "An ambition",
    mainPrompt: "Describe something you would like to achieve in the next few years.",
    bulletPoints: ["what you would like to achieve", "when you first had this idea", "what you need to do to achieve it", "and explain why you would like to achieve this"],
    roundingOff: ["Have you told other people about this?", "Do you think it will be difficult to achieve?"],
    discussionLead: "something you would like to achieve",
    part3Themes: [
      {
        theme: "success",
        questions: [
          "What does being successful mean to most people in your country?",
          "Which is more important for success, talent or hard work?",
          "Can someone be successful without earning a lot of money?",
          "Do you think people's ideas about success will be different in the future?",
        ],
      },
      {
        theme: "competition",
        questions: [
          "In what areas of life do people often compete with each other?",
          "What are the advantages and disadvantages of competition between students at school?",
          "Would society be better if people were less competitive?",
        ],
      },
    ],
  },
  {
    id: "local-change",
    topic: "A change in your area",
    mainPrompt: "Describe a change that has made your local area a better place to live.",
    bulletPoints: ["what the change was", "when this change happened", "who made the change happen", "and explain how this change has made your area better"],
    roundingOff: ["Do other people in your area feel the same way?", "Are there any other changes you would like to see?"],
    discussionLead: "a change that has improved your local area",
    part3Themes: [
      {
        theme: "improving towns and cities",
        questions: [
          "What facilities does a town need to be a good place to live?",
          "Which is more important in large cities, improving transport or improving housing?",
          "Who benefits most when an old area of a city is rebuilt?",
          "How can cities prepare for larger populations in the future?",
        ],
      },
      {
        theme: "people and change",
        questions: [
          "What kinds of change do people generally welcome?",
          "Why do older people sometimes find change more difficult than younger people?",
          "Some people feel that the world is changing too quickly. Do you agree?",
        ],
      },
    ],
  },
  {
    id: "special-meal",
    topic: "A special meal",
    mainPrompt: "Describe a special meal that you remember well.",
    bulletPoints: ["where you had this meal", "who you ate with", "what you ate", "and explain why you remember this meal so well"],
    roundingOff: ["Would you like to have the same meal again?", "Do you often eat with a large group of people?"],
    discussionLead: "a special meal you remember",
    part3Themes: [
      {
        theme: "eating habits",
        questions: [
          "How important is it for families in your country to eat together?",
          "How are young people's eating habits different from those of older people?",
          "Why do many people choose fast food even though they know it is unhealthy?",
          "What could governments do to encourage people to eat more healthily?",
        ],
      },
      {
        theme: "food production",
        questions: [
          "Where does most of the food in your country come from?",
          "Is it better to buy food produced locally or food from other countries?",
          "How do you think the food we eat will change as the world's population grows?",
        ],
      },
    ],
  },
];
