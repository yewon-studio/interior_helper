import { useTranslations } from 'next-intl';
import { addDaysYmd, buildMonthGrid, shiftMonth, weekDays } from '../lib/calendar';
import { scheduleHref, type ScheduleViewState } from '../lib/view-params';
import type { ScheduleEvent } from '../types';
import { CalendarMonth } from './CalendarMonth';
import { MonthNav, ViewSwitch } from './CalendarToolbar';
import { CalendarWeekList } from './CalendarWeekList';
import { DayEventsPanel } from './DayEventsPanel';
import { Timeline } from './Timeline';

export function ScheduleBoard({
  state,
  today,
  base,
  extraQuery = {},
  events,
  timeline,
  eventHref,
  projectNames,
  showVisibility,
  emptyText,
  allowTimeline = true,
}: {
  state: ScheduleViewState;
  today: string;
  base: string;
  extraQuery?: Record<string, string>;
  events: ScheduleEvent[];
  timeline?: {
    project: { startDate: string | null; endDate: string | null };
    events: ScheduleEvent[];
  };
  eventHref: (e: ScheduleEvent) => string;
  projectNames?: Map<string, string>;
  showVisibility: boolean;
  emptyText: string | null;
  allowTimeline?: boolean;
}) {
  const t = useTranslations('schedule');
  const href = (patch: Partial<ScheduleViewState>) =>
    scheduleHref(base, { ...state, ...patch }, extraQuery);
  const [year, month] = state.month.split('-').map(Number) as [number, number];
  const monthTitle = t('view.monthTitle', { year, month });
  const anchor = state.day ?? (today.startsWith(state.month) ? today : `${state.month}-01`);
  const week = weekDays(anchor);
  const grid = buildMonthGrid(state.month);
  const inGrid = events.length > 0;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {state.view === 'month' ? (
          <MonthNav
            title={monthTitle}
            prevHref={href({ month: shiftMonth(state.month, -1), day: null })}
            nextHref={href({ month: shiftMonth(state.month, 1), day: null })}
            todayHref={href({ month: today.slice(0, 7), day: today })}
          />
        ) : (
          <span />
        )}
        {allowTimeline ? (
          <ViewSwitch
            current={state.view}
            monthHref={href({ view: 'month' })}
            timelineHref={href({ view: 'timeline', day: null })}
          />
        ) : null}
      </div>

      {state.view === 'timeline' && timeline ? (
        <Timeline project={timeline.project} events={timeline.events} eventHref={eventHref} />
      ) : (
        <>
          {!inGrid && emptyText !== null ? (
            <p role="status" className="text-muted-foreground text-sm">
              {emptyText}
            </p>
          ) : null}
          <CalendarMonth
            month={state.month}
            today={today}
            selectedDay={state.day}
            events={events}
            eventHref={eventHref}
            dayHref={(day) => href({ day })}
            projectNames={projectNames}
            showVisibility={showVisibility}
            label={monthTitle}
          />
          {state.day && grid.flat().includes(state.day) ? (
            <DayEventsPanel
              day={state.day}
              events={events}
              eventHref={eventHref}
              closeHref={href({ day: null })}
              projectNames={projectNames}
            />
          ) : null}
          <CalendarWeekList
            days={week}
            today={today}
            events={events}
            eventHref={eventHref}
            prevHref={weekHref(href, addDaysYmd(anchor, -7))}
            nextHref={weekHref(href, addDaysYmd(anchor, 7))}
            projectNames={projectNames}
            showVisibility={showVisibility}
          />
        </>
      )}
    </div>
  );
}

function weekHref(href: (p: Partial<ScheduleViewState>) => string, day: string) {
  return href({ month: day.slice(0, 7), day });
}
