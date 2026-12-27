import { useState } from 'react'

import { ChatScreen } from '@/components/chat'
import type { AppScreenProps } from '@/components/phone-app'
import { RideMap } from '@/components/ride-map'
import { AutopilotToggle } from '@/features/driver/autopilot-toggle'
import { DriverIdlePanel } from '@/features/driver/driver-idle-panel'
import { DriverRidePanel } from '@/features/driver/driver-ride-panel'
import { NavigationBanner } from '@/features/driver/navigation-banner'
import { useVisibleRide } from '@/hooks/use-visible-ride'
import { getActiveRoute, getRideMapView, isChatOpen } from '@/lib/ride'

export function DriverApp({ session, motion, autopilotState, send }: AppScreenProps) {
  const { driver } = session
  const { ride: currentRide, dismissRide } = useVisibleRide(session.ride)
  const ride = currentRide?.status === 'requested' && !driver.online ? null : currentRide

  const [chatVisible, setChatVisible] = useState(false)

  function closeRide() {
    setChatVisible(false)
    dismissRide()
  }

  const view = ride ? getRideMapView(ride) : {}
  const activeRoute = ride && getActiveRoute(ride)

  return (
    <div className="flex h-full flex-col">
      <div className="relative min-h-0 flex-1">
        <RideMap
          {...view}
          focus={view.route ? [...view.route, driver.location] : [driver.location]}
          progress={motion?.progress}
          car={motion ?? driver}
          follow={activeRoute !== null}
        />
        {activeRoute && motion && <NavigationBanner route={activeRoute} motion={motion} />}
        <AutopilotToggle
          enabled={driver.autopilot}
          state={autopilotState}
          onChange={(enabled) => send({ type: 'set_autopilot', enabled })}
        />
      </div>

      {ride ? (
        <DriverRidePanel
          ride={ride}
          motion={motion}
          send={send}
          onOpenChat={() => setChatVisible(true)}
          onClose={closeRide}
        />
      ) : (
        <DriverIdlePanel driver={driver} send={send} />
      )}

      {ride && chatVisible && isChatOpen(ride) && (
        <ChatScreen
          role="driver"
          messages={ride.messages}
          onSend={(text) => send({ type: 'send_message', text })}
          onClose={() => setChatVisible(false)}
        />
      )}
    </div>
  )
}
