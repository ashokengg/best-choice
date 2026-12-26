'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import CloseRounded from '@mui/icons-material/CloseRounded';
import OpenInFullRounded from '@mui/icons-material/OpenInFullRounded';
import CloseFullscreenRounded from '@mui/icons-material/CloseFullscreenRounded';
import SmartToyOutlined from '@mui/icons-material/SmartToyOutlined';
import ArrowUpwardRounded from '@mui/icons-material/ArrowUpwardRounded';
import Tooltip from '@mui/material/Tooltip';
import { MENU_PRODUCTS, PRODUCTS, type Product } from '../config/products';
import { TEXT } from '../constants';
import styles from './ChatAssistant.module.css';
import { useAccountRole } from '../context/AccountRoleContext';

type ChatLink = {
  href: string;
  label: string;
};

type ChatMessage = {
  id: number;
  role: 'assistant' | 'user';
  text: string;
  products?: Product[];
  links?: ChatLink[];
};

const GET_TOGETHER_WELCOME = 'I can help you manage plan groups, invite members, discuss places, and save group memories. Person profiles require a name of up to 10 characters, gender, passion, marital status, and an image. Instagram is optional.';
const GET_TOGETHER_QUESTIONS = [
  'How do I add a person?',
  'How do I invite members?',
  'How do we choose a destination?',
  'How do I complete an event?',
  'What is PINYO mode?',
];

function createReply(query: string, allowFavorites = true, isGetTogetherPage = false): Omit<ChatMessage, 'id' | 'role'> {
  const normalized = query.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').trim();

  if (isGetTogetherPage && /\b(required|mandatory|details|fields)\b/.test(normalized)) {
    return {
      text: 'Every profile needs a name of up to 10 characters, gender, passion (up to 250 characters), marital status, and an image. Instagram is optional. If you add it, an available Instagram profile photo can be used.',
      links: [{ href: '/get-together#person-title', label: 'Add person details' }],
    };
  }

  if (isGetTogetherPage && /\b(invite|invitation|join|membership|member|admin)\b/.test(normalized)) {
    return {
      text: 'A group admin can create a one-use invite link from Group tools. It expires after seven days. Admins can promote or remove members while the group is Active; an invitee must sign in before joining.',
      links: [{ href: '/get-together#people-title', label: 'Open group tools' }],
    };
  }

  if (isGetTogetherPage && /\b(destination|place|location|pin code|pincode|map|where are we going)\b/.test(normalized)) {
    return {
      text: 'Active group members can suggest places and discuss each idea. The group admin chooses the final destination, and changing that choice needs a reason. Map directions open in Google Maps. PIN-code ideas require a configured provider and should be verified before travel.',
      links: [{ href: '/get-together#people-title', label: 'Open destination ideas' }],
    };
  }

  if (isGetTogetherPage && /\b(status|on hold|pause|complete|finish|close event)\b/.test(normalized)) {
    return {
      text: 'A group admin can place an Active group on hold, reactivate it, or complete the event. Completing it freezes the profiles and creates an Our Memories page for the group.',
      links: [{ href: '/get-together#people-title', label: 'Open event controls' }],
    };
  }

  if (isGetTogetherPage && /\b(pinyo|spotlight|projector|memory|memories|replay)\b/.test(normalized)) {
    return {
      text: 'Spotlight reveals profile descriptions with Previous, Next, Pause, and Fullscreen controls. PINYO is an optional group mode for groups with at least 10 members and an uploaded sound. After an event is completed, its Our Memories page can be replayed by group members.',
      links: [{ href: '/get-together#people-title', label: 'Open group profiles' }],
    };
  }

  if (isGetTogetherPage && /\b(tip|donat|orphanage|payment)\b/.test(normalized)) {
    return {
      text: 'Tips and donations are currently disabled because no payment provider or verified orphanage has been configured. Planning remains available.',
      links: [{ href: '/get-together#people-title', label: 'Return to the plan' }],
    };
  }

  if (isGetTogetherPage && /\b(song|music|audio|sound)\b/.test(normalized)) {
    return {
      text: 'A profile can include one optional uploaded audio clip. The same clip can play from the profile or in PINYO mode. Clips must be no larger than 256 KB.',
      links: [{ href: '/get-together#person-title', label: 'Edit person details' }],
    };
  }

  if (isGetTogetherPage && /\b(delete|remove)\b/.test(normalized)) {
    return {
      text: 'Open the person card menu, choose Delete, and enter a reason in the confirmation popup.',
      links: [{ href: '/get-together#people-title', label: 'View group members' }],
    };
  }

  if (isGetTogetherPage && /\b(edit|update)\b/.test(normalized)) {
    return {
      text: 'Open the three-dot menu on a person card and choose Edit. Update the required details, then save your changes.',
      links: [{ href: '/get-together#people-title', label: 'View group members' }],
    };
  }

  if (isGetTogetherPage && /\b(image|photo|instagram|passion|gender|marital|married)\b/.test(normalized)) {
    return {
      text: 'Name (up to 10 characters), gender, passion, marital status, and an image are required. Instagram is optional. Passion can be up to 250 characters; an available Instagram profile photo can be used when you add a profile link.',
      links: [{ href: '/get-together#person-title', label: 'Add person details' }],
    };
  }

  if (isGetTogetherPage && /\b(add|create|group|person|people|profile|plan|together)\b/.test(normalized)) {
    return {
      text: 'Create a plan group first. Then choose that group, complete every required profile field, and add the person to the group.',
      links: [
        { href: '/get-together#groups-title', label: 'Create a plan group' },
        { href: '/get-together#person-title', label: 'Add person details' },
      ],
    };
  }

  const product = [...PRODUCTS]
    .sort((a, b) => b.title.length - a.title.length)
    .find((item) => normalized.includes(item.title.toLowerCase()) || normalized.includes(item.slug));

  if (product) {
    return {
      text: `${product.tagline}. ${product.detailDescription ?? ''}`.trim(),
      products: [product],
      links: [{ href: `/${product.slug}`, label: TEXT.chat.viewItem }],
    };
  }

  if (/\b(menu|dishes|items|food|snacks|what can i order)\b/.test(normalized)) {
    return {
      text: TEXT.chat.menuReply,
      products: MENU_PRODUCTS.slice(0, 4),
      links: [{ href: '/#menu', label: TEXT.chat.browseMenu }],
    };
  }

  if (/\b(track|tracking|order status|order history|past orders)\b/.test(normalized)) {
    return {
      text: TEXT.chat.ordersReply,
      links: [{ href: '/orders', label: TEXT.chat.viewOrders }],
    };
  }

  if (allowFavorites && /\b(favourite|favorites|favourites|saved)\b/.test(normalized)) {
    return {
      text: TEXT.chat.favoritesReply,
      links: [{ href: '/favorites', label: TEXT.chat.viewFavorites }],
    };
  }

  if (/\b(cart|checkout|pay|payment|order|buy)\b/.test(normalized)) {
    return {
      text: TEXT.chat.orderReply,
      links: [
        { href: '/#menu', label: TEXT.chat.browseMenu },
        { href: '/cart', label: TEXT.chat.openCart },
      ],
    };
  }

  if (/\b(delivery|deliver|hours|open|closing|contact|phone|address)\b/.test(normalized)) {
    return {
      text: TEXT.chat.unspecifiedReply,
      links: [{ href: '/about', label: TEXT.chat.aboutUs }],
    };
  }

  if (/\b(hi|hello|hey|help)\b/.test(normalized)) {
    return {
      text: TEXT.chat.greetingReply,
      links: [
        { href: '/#menu', label: TEXT.chat.browseMenu },
        { href: '/orders', label: TEXT.chat.viewOrders },
      ],
    };
  }

  return {
    text: isGetTogetherPage
      ? 'I can help with plan groups and person profiles. Ask me how to add, edit, or remove someone.'
      : TEXT.chat.fallbackReply,
    links: isGetTogetherPage
      ? [{ href: '/get-together#groups-title', label: 'Open Get Together planner' }]
      : [
          { href: '/#menu', label: TEXT.chat.browseMenu },
          { href: '/cart', label: TEXT.chat.openCart },
        ],
  };
}

export default function ChatAssistant() {
  const { canUseFavorites } = useAccountRole();
  const pathname = usePathname();
  const isGetTogetherPage = pathname?.startsWith('/get-together') ?? false;
  const [isOpen, setIsOpen] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    { id: 0, role: 'assistant', text: isGetTogetherPage ? GET_TOGETHER_WELCOME : TEXT.chat.welcome },
  ]);
  const nextId = useRef(1);
  const conversationRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const welcome = isGetTogetherPage ? GET_TOGETHER_WELCOME : TEXT.chat.welcome;
    const contextMessageId = nextId.current++;
    setMessages((current) => {
      if (current.length === 1 && current[0].id === 0) {
        return current[0].text === welcome ? current : [{ ...current[0], text: welcome }];
      }

      const contextMessage = isGetTogetherPage
      ? 'You are in the Get Together planner. I can help with memberships, destination ideas, event controls, profiles, PINYO, and memories.'
        : 'You are back in the food shop. I can help with the menu, orders, and delivery.';
      if (current[current.length - 1]?.text === contextMessage) return current;

      return [
        ...current,
        {
          id: contextMessageId,
          role: 'assistant',
          text: contextMessage,
          ...(isGetTogetherPage ? { links: [{ href: '/get-together#groups-title', label: 'Open planner' }] } : {}),
        },
      ];
    });
  }, [isGetTogetherPage]);

  useEffect(() => {
    if (!isOpen) return;
    conversationRef.current?.scrollTo({ top: conversationRef.current.scrollHeight, behavior: 'smooth' });
    inputRef.current?.focus();
  }, [isOpen, messages]);

  const sendMessage = (message: string) => {
    const text = message.trim();
    if (!text) return;

    setMessages((current) => [
      ...current,
      { id: nextId.current++, role: 'user', text },
      { id: nextId.current++, role: 'assistant', ...createReply(text, canUseFavorites, isGetTogetherPage) },
    ]);
    setInput('');
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    sendMessage(input);
  };

  return (
    <div className={styles.widget}>
      {isOpen && (
        <section
          aria-label={TEXT.chat.title}
          aria-modal="false"
          className={`${styles.panel} ${isMaximized ? styles.maximized : ""}`}
          role="dialog"
        >
          <header className={styles.header}>
            <span className={styles.avatar} aria-hidden="true">
              <SmartToyOutlined />
            </span>
            <div className={styles.headerText}>
              <strong>{TEXT.chat.title}</strong>
              <span>{isGetTogetherPage ? 'Plan groups and profiles' : TEXT.chat.subtitle}</span>
            </div>
            <button
              aria-label={isMaximized ? 'Minimize chat' : 'Maximize chat'}
              className={styles.closeButton}
              onClick={() => setIsMaximized((maximized) => !maximized)}
              title={isMaximized ? 'Minimize' : 'Maximize'}
              type="button"
            >
              {isMaximized ? <CloseFullscreenRounded /> : <OpenInFullRounded />}
            </button>
            <button
              aria-label={TEXT.chat.close}
              className={styles.closeButton}
              onClick={() => { setIsOpen(false); setIsMaximized(false); }}
              type="button"
            >
              <CloseRounded />
            </button>
          </header>

          <div className={styles.conversation} ref={conversationRef} aria-live="polite">
            {messages.map((message) => (
              <article
                className={`${styles.message} ${message.role === 'user' ? styles.userMessage : styles.assistantMessage}`}
                key={message.id}
              >
                <p>{message.text}</p>
                {message.products?.map((product) => (
                  <div className={styles.productCard} key={product.slug}>
                    <span>{product.title}</span>
                    <span>{TEXT.money.symbol}{product.price}</span>
                  </div>
                ))}
                {message.links && (
                  <div className={styles.messageLinks}>
                    {message.links.map((link) => (
                      <Link href={link.href} key={link.href}>{link.label}</Link>
                    ))}
                  </div>
                )}
              </article>
            ))}
            {messages.length === 1 && (
              <div className={styles.quickQuestions}>
                {(isGetTogetherPage ? GET_TOGETHER_QUESTIONS : [TEXT.chat.menuQuestion, TEXT.chat.orderQuestion, TEXT.chat.trackQuestion]).map((question) => (
                  <button key={question} onClick={() => sendMessage(question)} type="button">
                    {question}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form className={styles.composer} onSubmit={handleSubmit}>
            <label className={styles.visuallyHidden} htmlFor="chat-message">{TEXT.chat.inputLabel}</label>
            <input
              autoComplete="off"
              id="chat-message"
              maxLength={300}
              onChange={(event) => setInput(event.target.value)}
              placeholder={TEXT.chat.placeholder}
              ref={inputRef}
              value={input}
            />
            <button aria-label={TEXT.chat.send} disabled={!input.trim()} type="submit">
              <ArrowUpwardRounded />
            </button>
          </form>
        </section>
      )}
      <Tooltip
        arrow
        disableInteractive
        enterDelay={350}
        placement="left"
        slotProps={{
          tooltip: {
            sx: {
              border: '1px solid rgba(40, 115, 72, 0.12)',
              borderRadius: '8px',
              backgroundColor: '#fffdf8',
              boxShadow: '0 8px 24px rgba(33, 54, 38, 0.18)',
              color: '#294d35',
              fontSize: '0.78rem',
              fontWeight: 700,
              padding: '9px 11px',
            },
          },
          arrow: { sx: { color: '#fffdf8' } },
        }}
        title={isOpen ? '' : 'May i help you?'}
      >
        <button
          aria-expanded={isOpen}
          aria-label={isOpen ? TEXT.chat.close : TEXT.chat.open}
          className={styles.launcher}
          onClick={() => setIsOpen((open) => !open)}
          type="button"
        >
          {isOpen ? <CloseRounded /> : <SmartToyOutlined />}
        </button>
      </Tooltip>
    </div>
  );
}
