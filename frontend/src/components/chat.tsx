import { ArrowLeft, ArrowUp, ChevronRight, MessageCircle } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DRIVER, PASSENGER } from '@/lib/ride'
import { cn } from '@/lib/utils'
import type { ChatMessage, Role } from '@/types'

const MAX_MESSAGE_LENGTH = 200

/** Shows the last message and opens the chat. */
export function ChatButton({ messages, onOpen }: { messages: ChatMessage[]; onOpen: () => void }) {
  return (
    <button
      type="button"
      aria-label="Open chat"
      className="flex w-full items-center gap-3 rounded-2xl border p-4 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      onClick={onOpen}
    >
      <MessageCircle className="size-5 shrink-0" />
      <span className="line-clamp-2 min-w-0 flex-1 text-[15px]">
        {messages.at(-1)?.text ?? 'Send a message'}
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
    </button>
  )
}

/** The last words of the driver when a ride ends. */
export function DriverNote({ messages }: { messages: ChatMessage[] }) {
  const note = messages.findLast(({ sender }) => sender === 'driver')
  if (!note) return null
  return (
    <p className="rounded-2xl bg-muted p-4 text-[15px]">
      <span className="font-semibold">{DRIVER.name}:</span> {note.text}
    </p>
  )
}

interface ChatScreenProps {
  role: Role
  messages: ChatMessage[]
  onSend: (text: string) => void
  onClose: () => void
}

export function ChatScreen({ role, messages, onSend, onClose }: ChatScreenProps) {
  const [text, setText] = useState('')
  const listRef = useRef<HTMLOListElement>(null)
  const contact = role === 'passenger' ? DRIVER : PASSENGER

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [messages.length])

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!text.trim()) return
    onSend(text)
    setText('')
  }

  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-background pt-15 pb-9">
      <header className="flex items-center gap-2 border-b px-3 pb-3">
        <Button
          variant="outline"
          size="icon"
          className="border-0"
          aria-label="Close chat"
          onClick={onClose}
        >
          <ArrowLeft />
        </Button>
        <h2 className="text-lg font-bold">{contact.name}</h2>
      </header>

      <ol ref={listRef} className="flex flex-1 flex-col gap-2 overflow-y-auto p-4">
        {messages.map((message, index) => (
          <li
            key={index}
            className={cn(
              'max-w-[80%] rounded-2xl px-4 py-2.5 text-[15px] break-words',
              message.sender === role
                ? 'self-end bg-primary text-primary-foreground'
                : 'self-start bg-secondary',
            )}
          >
            {message.text}
          </li>
        ))}
      </ol>

      <form className="flex items-center gap-2 px-4 pt-2" onSubmit={submit}>
        <Input
          autoFocus
          aria-label="Message"
          placeholder="Message"
          maxLength={MAX_MESSAGE_LENGTH}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Button type="submit" size="icon" aria-label="Send" disabled={!text.trim()}>
          <ArrowUp />
        </Button>
      </form>
    </div>
  )
}
